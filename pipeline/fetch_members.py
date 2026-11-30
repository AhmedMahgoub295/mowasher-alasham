# Index constituents stay as the last capture in members.json.
# Refreshing from the official EGX index pages is still pending; no third-party API is called.
import json,os
if not os.path.exists('members.json'):
    json.dump({},open('members.json','w'))
print('members.json kept as is')
