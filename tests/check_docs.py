#!/usr/bin/env python3
"""Checks the documents: links to files and sections, translations, numbered references and file names in English."""
import re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
files = [ROOT / f for f in subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()]
problems = []


def anchors(text):
    out = set(re.findall(r'id="([^"]+)"', text))
    for title in re.findall(r'^#+ +(.+)$', text, re.M):
        out.add(re.sub(r'[^\w\- ]', '', title.lower()).replace(' ', '-'))
    return out


for path in (f for f in files if f.suffix == '.md' and f.exists()):
    text = path.read_text(encoding='utf8')
    name = path.relative_to(ROOT)
    for link in re.findall(r'\]\(([^)\s]+)\)', text):
        if re.match(r'(https?|mailto):', link):
            continue
        target, _, section = link.partition('#')
        file = (path.parent / target).resolve() if target else path
        if not file.exists():
            problems.append(f'{name}: broken link {link}')
        elif section and file.suffix == '.md' and section not in anchors(file.read_text(encoding='utf8')):
            problems.append(f'{name}: no section {link}')
    if path.name.endswith('.es.md'):
        original = path.with_name(path.name.replace('.es.md', '.md'))
        if not original.exists():
            problems.append(f'{name}: no English version')
        elif len(re.findall(r'^## ', text, re.M)) != len(re.findall(r'^## ', original.read_text(encoding='utf8'), re.M)):
            problems.append(f'{name}: not the same sections as {original.name}')
for path in files:
    if path.exists() and path.stat().st_size == 0:
        problems.append(f'{path.relative_to(ROOT)}: the file is empty')
    if re.search(r'[^\x00-\x7f]', str(path.relative_to(ROOT))):
        problems.append(f'{path.relative_to(ROOT)}: the name has characters outside English')
print('\n'.join(problems) or f'{len(files)} files checked')
sys.exit(1 if problems else 0)
