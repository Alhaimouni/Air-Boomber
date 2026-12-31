"""python pack.py <work folder>: writes js/f16jodata.js from the parts that build.py made"""
import sys, json, os
d = json.load(open(sys.argv[1]+'/parts.json')); out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../js/f16jodata.js')
rnd = lambda q: [rnd(i) for i in q] if isinstance(q, list) else round(q, 4) if isinstance(q, float) else q
d['parts'] = [{k: rnd(v) for k, v in p.items()} for p in d['parts']]
open(out, 'w').write('// The Jordanian F-16AM, modelled in Blender. Made by tools/f16jo; do not edit by hand\nG.F16JODATA = ' + json.dumps(d, separators=(',', ':')) + ';\n'); print(os.path.getsize(out)//1024, 'kB')
