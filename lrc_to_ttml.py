import re
import customtkinter as cctk
import xml.etree.ElementTree as ET
from xml.dom import minidom
from tkinter import messagebox
from pygments import lex
from pygments.lexers.templates import XmlLexer
from pygments.token import Token

# 设置主题和颜色
cctk.set_appearance_mode("system")  # 支持 "dark", "light", "system"
cctk.set_default_color_theme("blue") # 支持 "blue", "green", "dark-blue"

def time_fmt(t_str):
    try:
        t_str = t_str.strip('[]<> ')
        parts = t_str.split(':')
        m = int(parts[0])
        s = float(parts[1])
        h = m // 60
        m = m % 60
        return f"{h:02d}:{m:02d}:{s:06.3f}"
    except: return "00:00:00.000"

def has_cjk(text):
    return any('\u4e00' <= char <= '\u9fff' or '\u3040' <= char <= '\u30ff' or '\uac00' <= char <= '\ud7af' for char in text)

def clean_lyric_text(text):
    return re.sub(r'<[^>]+>', '', text)

def apply_xml_highlight(text_widget, xml_text):
    """对XML文本进行语法高亮"""
    # 清空文本框
    text_widget.delete("1.0", "end")
    
    # 定义颜色映射
    token_colors = {
        Token.Name.Tag: "#FF6B6B",  # 标签名 - 红色
        Token.Name.Attribute: "#4ECDC4",  # 属性 - 青色
        Token.Literal.String: "#F7DC6F",  # 字符串值 - 黄色
        Token.String: "#F7DC6F",  # 字符串值 - 黄色
        Token.Punctuation: "#D5DBDB",  # 标点符号 - 浅灰色
        Token.Comment.Preproc: "#85C1E9",  # XML声明/注释 - 蓝色
        Token.Text: "#FFFFFF",  # 文本 - 白色
    }
    
    # 配置所有可能的标签颜色
    for token_type in token_colors:
        text_widget.tag_config(str(token_type), foreground=token_colors[token_type])
    # 默认颜色
    text_widget.tag_config("default", foreground="#FFFFFF")
    
    # 使用pygments进行高亮
    lexer = XmlLexer()
    for token_type, value in lex(xml_text, lexer):
        if value:
            if token_type in token_colors:
                text_widget.insert("end", value, str(token_type))
            else:
                text_widget.insert("end", value, "default")

class ModernConverter(cctk.CTk):
    def __init__(self):
        super().__init__()

        self.title("LRC to Apple TTML Pro")
        self.geometry("1200x800")

        # 配置网格布局 (1行2列)
        self.grid_columnconfigure((0, 1), weight=1)
        self.grid_rowconfigure(0, weight=1)

        # --- 左侧布局 ---
        self.left_frame = cctk.CTkFrame(self, corner_radius=10)
        self.left_frame.grid(row=0, column=0, padx=20, pady=20, sticky="nsew")
        self.left_frame.grid_rowconfigure(1, weight=1)
        self.left_frame.grid_columnconfigure(0, weight=1)

        self.label_in = cctk.CTkLabel(self.left_frame, text="RAW LRC INPUT", font=cctk.CTkFont(size=14, weight="bold"))
        self.label_in.grid(row=0, column=0, pady=10)

        self.input_text = cctk.CTkTextbox(self.left_frame, font=("Consolas", 13), border_width=2)
        self.input_text.grid(row=1, column=0, padx=15, pady=(0, 15), sticky="nsew")
        
        # 监听输入变化 (通过 KeyRelease 事件实现实时转换)
        self.input_text.bind("<KeyRelease>", lambda e: self.do_convert())

        # --- 右侧布局 ---
        self.right_frame = cctk.CTkFrame(self, corner_radius=10)
        self.right_frame.grid(row=0, column=1, padx=20, pady=20, sticky="nsew")
        self.right_frame.grid_rowconfigure(1, weight=1)
        self.right_frame.grid_columnconfigure(0, weight=1)

        self.label_out = cctk.CTkLabel(self.right_frame, text="TTML OUTPUT (LIVE)", font=cctk.CTkFont(size=14, weight="bold"), text_color="#1f6aa5")
        self.label_out.grid(row=0, column=0, pady=10)

        self.output_text = cctk.CTkTextbox(self.right_frame, font=("Consolas", 13), fg_color="#1e1e1e", border_width=2)
        self.output_text.grid(row=1, column=0, padx=15, pady=(0, 15), sticky="nsew")

        # --- 底部按钮区 ---
        self.bottom_frame = cctk.CTkFrame(self, height=80, fg_color="transparent")
        self.bottom_frame.grid(row=1, column=0, columnspan=2, sticky="ew", pady=(0, 20))

        self.copy_btn = cctk.CTkButton(self.bottom_frame, text="COPY TTML TO CLIPBOARD", 
                                       font=cctk.CTkFont(size=13, weight="bold"),
                                       height=45, width=300,
                                       command=self.copy_to_clip)
        self.copy_btn.pack(expand=True)
        
        # 保存当前XML文本
        self.current_xml = ""

    def do_convert(self):
        raw_content = self.input_text.get("1.0", "end-1c").strip()
        if not raw_content:
            self.output_text.delete("1.0", "end")
            return

        lines = raw_content.split('\n')
        meta = {'ar': 'Artist', 'ti': 'Song', 'al': ''}
        lyric_entries = []

        for line in lines:
            line = line.strip()
            if not line: continue
            m_meta = re.match(r'^\[(ti|ar|al):(.*)\]', line)
            if m_meta:
                meta[m_meta.group(1)] = m_meta.group(2).strip()
                continue
            m_line = re.match(r'^\[(\d+:\d+\.\d+)\](.*)', line)
            if m_line:
                lyric_entries.append({'time': m_line.group(1), 'content': m_line.group(2)})

        if not lyric_entries: return

        # 构建 XML 对象
        tt = ET.Element('tt', {
            'xmlns': 'http://www.w3.org/ns/ttml',
            'xmlns:ttm': 'http://www.w3.org/ns/ttml#metadata',
            'xmlns:amll': 'http://www.example.com/ns/amll',
            'xmlns:itunes': 'http://music.apple.com/lyric-ttml-internal'
        })
        head = ET.SubElement(tt, 'head')
        metadata = ET.SubElement(head, 'metadata')
        ET.SubElement(metadata, 'ttm:agent', {'type': 'person', 'xml:id': 'v1'})
        ET.SubElement(metadata, 'amll:meta', {'key': 'musicName', 'value': meta['ti']})
        ET.SubElement(metadata, 'amll:meta', {'key': 'artists', 'value': meta['ar']})
        ET.SubElement(metadata, 'amll:meta', {'key': 'album', 'value': meta['al']})
        
        body = ET.SubElement(tt, 'body', {'dur': '05:00.000'})
        div = ET.SubElement(body, 'div', {'begin': time_fmt(lyric_entries[0]['time'])})

        i = 0
        line_idx = 0
        while i < len(lyric_entries):
            curr = lyric_entries[i]
            translation = None
            if i + 1 < len(lyric_entries) and lyric_entries[i+1]['time'] == curr['time']:
                translation = clean_lyric_text(lyric_entries[i+1]['content']).strip()
                i += 2
            else: i += 1

            content = curr['content']
            word_matches = re.findall(r'<(\d+:\d+\.\d+)>([^<]*)', content)
            if not word_matches: continue

            is_cjk_line = has_cjk(content)
            l_start = time_fmt(word_matches[0][0])
            all_ts = re.findall(r'<(\d+:\d+\.\d+)>', content)
            l_end = time_fmt(all_ts[-1]) if all_ts else l_start

            p = ET.SubElement(div, 'p', {
                'begin': l_start, 'end': l_end,
                'ttm:agent': 'v1', 'itunes:key': f'L{line_idx}'
            })

            for j in range(len(word_matches)):
                w_start = time_fmt(word_matches[j][0])
                raw_text = word_matches[j][1]
                w_text = clean_lyric_text(raw_text)
                w_end = time_fmt(word_matches[j+1][0]) if j+1 < len(word_matches) else l_end
                
                # 过滤日语中的无效空格块
                if is_cjk_line and (not w_text or w_text.isspace()):
                    continue

                if raw_text:
                    span = ET.SubElement(p, 'span', {'begin': w_start, 'end': w_end})
                    span.text = w_text.strip() if is_cjk_line else w_text

            if translation:
                trans_span = ET.SubElement(p, 'span', {'ttm:role': 'x-translation', 'xml:lang': 'zh-CN'})
                trans_span.text = translation
            
            line_idx += 1

        xml_str = ET.tostring(tt, encoding='utf-8')
        pretty_xml = minidom.parseString(xml_str).toprettyxml(indent="  ")
        
        apply_xml_highlight(self.output_text, pretty_xml)
        # 保存原始XML供复制使用
        self.current_xml = pretty_xml

    def copy_to_clip(self):
        if self.current_xml:
            self.clipboard_clear()
            self.clipboard_append(self.current_xml)
            # 使用 CTk 的风格化提示（这里简单用 messagebox）
            messagebox.showinfo("Success", "TTML copied to clipboard!")

if __name__ == "__main__":
    app = ModernConverter()
    app.mainloop()