#!/usr/bin/env python3
"""Offline structural validation of the supplied handover assets, not the SMX engine."""
from pathlib import Path
import csv
import json
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]

def load(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))

def require(condition, message):
    if not condition:
        raise ValueError(message)

def unique(items, key):
    result = {x[key]: x for x in items}
    require(len(items) == len(result), f'duplicate {key}')
    return result

def main():
    with (ROOT / 'catalog/tags.csv').open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    catalog = unique(rows, 'svg')
    require(len(catalog) == 177, 'original catalog size')
    require(all(r['description'].strip() for r in rows), 'empty description')
    icons = {x.relative_to(ROOT / 'catalog/icons').as_posix() for x in (ROOT / 'catalog/icons').rglob('*.svg')}
    require(icons == set(catalog), 'catalog/icon mismatch')
    for key in icons:
        root = ET.parse(ROOT / 'catalog/icons' / key).getroot()
        require(root.tag.endswith('svg'), f'{key}: not SVG')
        _, _, w, h = map(float, root.attrib['viewBox'].split())
        require(w == h and w > 0, f'{key}: not square')
    print(f'PASS: {len(catalog)} original descriptions and square SVGs')
    cats = unique(load('catalog/categories.seed.json')['categories'], 'id')
    def depth(cid, visited=frozenset()):
        require(cid not in visited, f'category cycle at {cid}')
        c = cats[cid]
        parents = ([c['primaryParentId']] if c['primaryParentId'] else []) + c['secondaryParentIds']
        require(len(parents) == len(set(parents)), f'duplicate parent: {cid}')
        require(not parents or c['primaryParentId'], f'missing primary parent: {cid}')
        for parent in parents:
            require(parent in cats and cats[parent]['kind'] == 'branch', f'invalid parent: {cid}')
        return 1 + min(depth(x, visited | {cid}) for x in parents) if parents else 1
    for cid, c in cats.items():
        require(c['kind'] in {'branch','leaf'}, f'invalid category kind: {cid}')
        d = depth(cid)
        require(c['kind'] != 'leaf' or d >= 2, f'leaf depth: {cid}')
        if c.get('image'):
            require((ROOT / 'catalog' / c['image']).is_file(), f'missing category image: {cid}')
    seeds = unique(load('catalog/tag-definitions.seed.json')['definitions'], 'key')
    extra = unique(load('fixtures/tag-definitions.json')['definitions'], 'key')
    require(set(seeds) == set(catalog), 'seed coverage mismatch')
    require(not set(seeds) & set(extra), 'fixture key collision')
    defs = seeds | extra
    for key, d in defs.items():
        memberships = [d['primaryCategoryId']] + d['secondaryCategoryIds']
        require(len(set(memberships)) == len(memberships), f'duplicate membership: {key}')
        require(all(c in cats and cats[c]['kind']=='leaf' and depth(c)>=2 for c in memberships), f'invalid membership: {key}')
        if key in catalog:
            r = catalog[key]
            require(d['displayName'] == r['tag'], f'changed display name: {key}')
            parent = d['nativeParentKey']
            if r['type'] == 'genre':
                require(parent in catalog and catalog[parent]['type']=='category' and catalog[parent]['group']==r['group'], f'invalid native parent: {key}')
            else:
                require(parent is None, f'unexpected parent: {key}')
        for sig in unique(d['signatures'], 'id').values():
            for s in unique(sig['slots'], 'id').values():
                require(s['min']>=0 and (s['max'] is None or s['max']>=s['min']), f'bad cardinality {key}')
    print(f'PASS: {len(cats)} categories; {len(seeds)} catalog and {len(extra)} example definitions; valid leaf membership and genre parents')
    scene = load('fixtures/scene-example.json')
    registry = load('fixtures/registry-example.json')
    entities = {'scene': {scene['sceneId']}, 'character': set(unique(scene['characters'],'id')), 'appearance':set(unique(scene['appearances'],'id')), 'song_usage':set(unique(scene['songUsages'],'id')), 'song':set(unique(registry['songs'],'id')), 'recording':set(unique(registry['recordings'],'id'))}
    for a in scene['appearances']:
        require(a['characterId'] in entities['character'], 'unknown character reference')
    for r in registry['recordings']:
        require(r['songId'] in entities['song'], 'unknown song reference')
    for u in scene['songUsages']:
        require(u['recordingId'] is None or u['recordingId'] in entities['recording'], 'unknown recording reference')
    for a in unique(scene['assignments'],'id').values():
        definition = defs[a['tagKey']]
        signature = unique(definition['signatures'],'id')[a['signatureId']]
        slots = unique(signature['slots'],'id')
        require(set(a['slots']) == set(slots), f"slots mismatch {a['id']}")
        all_refs = []
        for sid, spec in slots.items():
            refs = a['slots'][sid]
            require(len(refs)>=spec['min'] and (spec['max'] is None or len(refs)<=spec['max']), f"cardinality {a['id']}")
            for r in refs:
                require(r['type'] in spec['allowedTypes'] and r['id'] in entities[r['type']], f"invalid ref {a['id']}")
            keys = [(r['type'],r['id']) for r in refs]
            require(len(set(keys))==len(keys), f"duplicate within slot {a['id']}")
            all_refs.extend(keys)
        if not signature['allowSameEntityAcrossSlots']:
            require(len(set(all_refs))==len(all_refs), f"duplicate role {a['id']}")
    for item in scene['assignments'] + scene['appearances'] + scene['songUsages']:
        for i in item['intervals']:
            require(0 <= i['start'] < i['end'] <= scene['durationSeconds'], f"bad interval {item['id']}")
    cfg = load('fixtures/rules-and-profiles.json')
    questions = unique(cfg['questions'],'id')
    for profile in cfg['profiles']:
        require(all(q in questions for q in profile['questions']), 'profile question missing')
    for q in questions.values():
        require(not q.get('categoryId') or q['categoryId'] in cats, 'question category missing')
        require(all(k in defs for k in q.get('tagKeys',[])), 'question tag missing')
    scenarios = unique(load('fixtures/scenarios.json')['scenarios'],'id')
    print(f"PASS: {len(scene['assignments'])} sample assignments, registry references, intervals, questionnaire references; {len(scenarios)} documented scenarios")
    print('Static checks only: no Stash or SMX runtime tested.')

if __name__ == '__main__':
    main()
