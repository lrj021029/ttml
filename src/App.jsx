import React, { useState, useEffect, useRef } from 'react'
import hljs from 'highlight.js'
import 'highlight.js/styles/atom-one-dark.css'

function parseTimestamp(ts) {
  // support mm:ss.xx or hh:mm:ss.xx
  const parts = ts.split(':').map(p => p.replace(',', '.'))
  let h = 0, m = 0, s = 0
  if (parts.length === 3) {
    h = parseInt(parts[0], 10)
    m = parseInt(parts[1], 10)
    s = parseFloat(parts[2])
  } else if (parts.length === 2) {
    m = parseInt(parts[0], 10)
    s = parseFloat(parts[1])
  }
  return h * 3600 + m * 60 + s
}

function secToTTML(sec) {
  if (sec < 0) sec = 0
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec - h * 3600 - m * 60
  const ms = Math.floor((s - Math.floor(s)) * 1000)
  const ss = Math.floor(s)
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(ss).padStart(2,'0')}.${String(ms).padStart(3,'0')}`
}

function parseLRC(text, opts = {}) {
  const lines = text.split(/\r?\n/)
  const cues = []
  const metaRe = /^\[(ti|ar|al|by|offset|length)\s*:/i

  for (const raw of lines) {
    let line = raw
    if (opts.removeMetadata && metaRe.test(line)) continue

    line = line.trim()
    if (!line) continue

    // Check for ESLRC format: [MM:SS.xx]char[MM:SS.xx]char...
    const eslrcTagRe = /^\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/
    if (eslrcTagRe.test(line)) {
      // ESLRC format with syllable-level timestamps
      const allTags = line.match(/\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/g) || []
      const syllableRe = /\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]([^\[]*)/g
      
      if (allTags.length > 1) {
        // Multiple timestamps -> ESLRC syllable format
        const startTime = parseTimestamp(line.match(/\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\]/)[1])
        const syllables = []
        let m
        while ((m = syllableRe.exec(line)) !== null) {
          const t = parseTimestamp(m[1])
          const txt = m[2]
          // Skip empty or whitespace-only syllables
          if (txt && txt.trim()) {
            syllables.push({ t, text: txt })
          }
        }
        if (syllables.length > 0) {
          cues.push({ start: startTime, text: '', syllables, fullText: line.replace(/\[\d{1,2}:\d{2}[^\]]*\]/g,'') })
          continue
        }
      }
    }

    // Standard LRC format: [mm:ss.xx]text
    const timeTags = []
    let rest = line
    const leading = rest.match(/^(?:\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\])+/)
    if (leading) {
      const tags = leading[0].match(/\d{1,2}:\d{2}(?:[.:]\d{1,3})?/g) || []
      for (const t of tags) timeTags.push(parseTimestamp(t))
      rest = rest.slice(leading[0].length).trim()
    }

    // find inline syllable timestamps like <mm:ss.xx>syll
    const syllRe = /<(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)>([^<]*)/g
    const syllables = []
    let m
    while ((m = syllRe.exec(rest)) !== null) {
      const txt = m[2]
      // Skip empty or whitespace-only syllables
      if (txt && txt.trim()) {
        syllables.push({ t: parseTimestamp(m[1]), text: txt })
      }
    }

    if (timeTags.length === 0 && syllables.length === 0) {
      if (rest === '') continue
      timeTags.push(0)
    }

    for (const t of timeTags) {
      cues.push({ start: t, text: rest, syllables })
    }
  }

  // sort by start
  cues.sort((a,b)=>a.start - b.start)
  
  // Merge lines with same start time (e.g., original + translation)
  const merged = []
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i]
    
    // Check if next cue has same start time
    if (i + 1 < cues.length && cues[i + 1].start === cue.start) {
      // Merge multiple lines at same time
      const group = [cue]
      let j = i + 1
      while (j < cues.length && cues[j].start === cue.start) {
        group.push(cues[j])
        j++
      }
      
      // Combine: prioritize line with syllables as primary, others as secondary
      const primary = group.find(c => c.syllables && c.syllables.length > 0) || group[0]
      const secondaries = group.filter(c => c !== primary)
      
      // Merge texts: primary line with its syllables, plus secondary translations
      const mergedCue = {
        start: primary.start,
        text: primary.text,
        syllables: primary.syllables,
        translations: secondaries.map(c => c.text) // Store translations
      }
      merged.push(mergedCue)
      i = j - 1
    } else {
      merged.push(cue)
    }
  }
  
  // assign end times
  for (let i=0;i<merged.length;i++) {
    if (i < merged.length-1) merged[i].end = merged[i+1].start
    else merged[i].end = null
  }

  return merged
}

function buildTTML(cues, opts = {}) {
  // Calculate total duration
  let maxTime = 0
  for (const cue of cues) {
    if (cue.end !== null && cue.end > maxTime) maxTime = cue.end
    else if (cue.end === null && cue.start > maxTime) maxTime = cue.start
    
    if (cue.syllables && cue.syllables.length > 0) {
      const lastSyll = cue.syllables[cue.syllables.length - 1]
      if (lastSyll.t > maxTime) maxTime = lastSyll.t
    }
  }
  
  // Add buffer for safety
  maxTime = Math.ceil(maxTime * 1000) / 1000 + 0.5

  const header = `<?xml version="1.0" encoding="UTF-8"?>
<tt xmlns="http://www.w3.org/ns/ttml" xmlns:ttm="http://www.w3.org/ns/ttml#metadata" xmlns:itunes="http://music.apple.com/lyric-ttml-internal" itunes:timing="Word">
  <head>
    <metadata>
      <ttm:agent type="person" xml:id="v1"/>
    </metadata>
  </head>
  <body dur="${secToTTML(maxTime)}">
    <div begin="00:00:00.000" end="${secToTTML(maxTime)}">`
  
  const footer = `    </div>
  </body>
</tt>`

  const parts = [header]
  
  // Track line numbers for itunes:key
  let lineNum = 0
  
  for (const cue of cues) {
    lineNum++
    const begin = secToTTML(cue.start)
    const endAttr = cue.end ? ` end="${secToTTML(cue.end)}"` : ''
    const itunesKey = `itunes:key="L${lineNum}"`
    
    let pTag = ''
    if (cue.syllables && cue.syllables.length > 0) {
      // Build spans with begin/end times for each word/char
      const spans = []
      for (let i = 0; i < cue.syllables.length; i++) {
        const s = cue.syllables[i]
        const b = secToTTML(s.t)
        // End time is the start of next syllable, or cue end, or estimate
        let e
        if (i < cue.syllables.length - 1) {
          e = secToTTML(cue.syllables[i + 1].t)
        } else if (cue.end) {
          e = secToTTML(cue.end)
        } else {
          // Estimate: add 0.2s to current syllable time
          e = secToTTML(s.t + 0.2)
        }
        const txt = opts.stripSpaces ? s.text.replace(/\s+/g,'') : s.text
        spans.push(`<span xmlns="" begin="${b}" end="${e}">${escapeXml(txt)}</span>`)
      }
      pTag = `      <p xmlns="" begin="${begin}"${endAttr} ttm:agent="v1" ${itunesKey}>`
      parts.push(pTag)
      parts.push(...spans)
    } else {
      // For lines without syllables, just wrap text
      const txt = opts.stripSpaces ? cue.text.replace(/\s+/g,'') : cue.text
      pTag = `      <p xmlns="" begin="${begin}"${endAttr} ttm:agent="v1" ${itunesKey}>`
      parts.push(pTag)
      parts.push(`${escapeXml(txt)}`)
    }
    
    // If there are translations, output them as <span> without time attributes
    if (cue.translations && cue.translations.length > 0) {
      for (const trans of cue.translations) {
        const txt = opts.stripSpaces ? trans.replace(/\s+/g,'') : trans
        parts.push(`<span xmlns="" ttm:role="x-translation" xml:lang="zh-CN">${escapeXml(txt)}</span>`)
      }
    }
    
    parts.push('</p>')
  }
  
  parts.push(footer)
  return parts.join('\n')
}

function escapeXml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}

export default function App(){
  const [input, setInput] = useState('')
  const [format, setFormat] = useState('lrc')
  const [removeSpaces, setRemoveSpaces] = useState(false)
  const [removeMetadata, setRemoveMetadata] = useState(true)
  const [output, setOutput] = useState('')
  const [copied, setCopied] = useState(null)
  const outputRef = useRef(null)
  const particlesRef = useRef([])
  const mousePos = useRef({ x: 0, y: 0 })
  const canvasRef = useRef(null)

  // 粒子效果
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    canvas.width = window.innerWidth
    canvas.height = window.innerHeight

    const handleMouseMove = (e) => {
      mousePos.current = { x: e.clientX, y: e.clientY }
      for (let i = 0; i < 3; i++) {
        particlesRef.current.push({
          x: e.clientX,
          y: e.clientY,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6 - 2,
          life: 1,
          size: Math.random() * 3 + 2
        })
      }
    }

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      particlesRef.current = particlesRef.current.filter(p => {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.1 // gravity
        p.life -= 0.015
        
        ctx.fillStyle = `rgba(139, 92, 246, ${p.life * 0.6})`
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
        
        return p.life > 0
      })

      requestAnimationFrame(animate)
    }

    window.addEventListener('mousemove', handleMouseMove)
    animate()

    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  // 高亮 TTML
  useEffect(() => {
    if (outputRef.current && output) {
      const highlighted = hljs.highlight(output, { language: 'xml', ignoreIllegals: true }).value
      outputRef.current.innerHTML = highlighted
    }
  }, [output])

  useEffect(()=>{
    try {
      const opts = { stripSpaces: removeSpaces, removeMetadata }
      const cues = parseLRC(input, opts)
      const ttml = buildTTML(cues, opts)
      setOutput(ttml)
    } catch(e) {
      setOutput('转换失败: '+String(e))
    }
  }, [input, removeSpaces, removeMetadata, format])

  function copy(text){
    navigator.clipboard.writeText(text)
    setCopied('output')
    setTimeout(() => setCopied(null), 2000)
  }

  async function paste(){
    try {
      const text = await navigator.clipboard.readText()
      setInput(text)
      setCopied('input')
      setTimeout(() => setCopied(null), 2000)
    } catch(e) {
      alert('无法访问剪贴板')
    }
  }

  return (
    <div className="container">
      <canvas ref={canvasRef} className="particle-canvas"></canvas>
      <div className="background-gradient"></div>
      <div className="content-wrapper">
        <header>
          <div className="header-content">
            <h1>✨ 歌词转 TTML 转换器</h1>
            <p className="subtitle">将 LRC 歌词转换为 Apple TTML 格式</p>
          </div>
        </header>
        
        <div className="controls">
          <div className="control-group">
            <label className="control-label">输入格式：
              <select value={format} onChange={e=>setFormat(e.target.value)} className="control-select">
                <option value="lrc">LRC</option>
                <option value="eslrc">ESLRC</option>
              </select>
            </label>
          </div>
          <div className="control-group">
            <label className="checkbox-label">
              <input type="checkbox" checked={removeSpaces} onChange={e=>setRemoveSpaces(e.target.checked)}/>
              <span>删除空白字符</span>
            </label>
          </div>
          <div className="control-group">
            <label className="checkbox-label">
              <input type="checkbox" checked={removeMetadata} onChange={e=>setRemoveMetadata(e.target.checked)}/>
              <span>去除元数据</span>
            </label>
          </div>
        </div>

        <main>
          <section className="pane pane-input">
            <div className="pane-header">
              <div className="pane-title">📝 输入 (LRC / ESLRC)</div>
              <button 
                className={`copy-btn ${copied === 'input' ? 'copied' : ''}`}
                onClick={paste}
              >
                {copied === 'input' ? '✓ 已粘贴' : '粘贴'}
              </button>
            </div>
            <textarea 
              className="big" 
              value={input} 
              onChange={e=>setInput(e.target.value)} 
              placeholder={'将 LRC 或 ESLRC 文本粘贴到此处\n\nLRC 示例：\n[00:00.00]第一句歌词\n[00:04.00]第二句歌词\n\nESLRC 示例（逐字，空白时间戳自动删除）：\n[00:45.858]迷[00:46.110]迷[00:46.382]蒙[00:46.561]蒙[00:46.990] [00:46.990]你[00:47.344]给[00:47.678]的'} 
            />
          </section>

          <section className="pane pane-output">
            <div className="pane-header">
              <div className="pane-title">🎵 输出 (TTML)</div>
              <button 
                className={`copy-btn ${copied === 'output' ? 'copied' : ''}`}
                onClick={()=>copy(output)}
              >
                {copied === 'output' ? '✓ 已复制' : '复制'}
              </button>
            </div>
            <pre className="output-highlight">
              <code ref={outputRef}>{output}</code>
            </pre>
          </section>
        </main>

        <footer>
          <small>💡 支持 LRC 和 ESLRC 格式 • 符合 iTunes TTML 规范</small>
        </footer>
      </div>
    </div>
  )
}
