import os
import re

cookies = set()
cookie_sets = set()
local_storage = set()

for root, dirs, files in os.walk('.'):
    if any(x in root for x in ['node_modules', '.git', '.next', 'dist']):
        continue
    for f in files:
        if f.endswith(('.ts', '.tsx', '.js', '.mjs')):
            file_path = os.path.join(root, f)
            with open(file_path, 'r', encoding='utf-8', errors='ignore') as fl:
                content = fl.read()
                # Find cookies read
                for m in re.finditer(r'cookie(?:Store)?\.get\([\'"]([^\'"]+)[\'"]\)', content):
                    cookies.add((m.group(1), file_path))
                # Find cookies set
                for m in re.finditer(r'cookie(?:Store)?\.set\([\'"]([^\'"]+)[\'"]', content):
                    cookie_sets.add((m.group(1), file_path))
                # Find localStorage
                for m in re.finditer(r'localStorage\.(?:getItem|setItem)\([\'"]([^\'"]+)[\'"]', content):
                    local_storage.add((m.group(1), file_path))

print('=== COOKIES READ ===')
for c, f in sorted(cookies):
    print(f'{c} in {f}')

print('\n=== COOKIES SET ===')
for c, f in sorted(cookie_sets):
    print(f'{c} in {f}')

print('\n=== LOCAL STORAGE KEYS ===')
for ls, f in sorted(local_storage):
    print(f'{ls} in {f}')
