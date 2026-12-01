# Exit 0 when the freshly built snapshot differs from the deployed one, 1 when only fetch stamps moved.
import json, sys
VOLATILE = ('asof', 'fetchedAt', 'officialNewsFetchedAt')
def load(path):
    s = open(path, encoding='utf-8').read()
    j = json.loads(s[s.index('{'):s.rindex(';')])
    def strip(o):
        if isinstance(o, dict):
            return {k: strip(v) for k, v in o.items() if k not in VOLATILE}
        if isinstance(o, list):
            return [strip(x) for x in o]
        return o
    return strip(j)
old, new = load('/tmp/data.old.ts'), load('src/data.ts')
sys.exit(0 if old != new else 1)
