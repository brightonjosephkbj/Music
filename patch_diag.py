p = 'services/mediaConvert.js'
s = open(p).read()
assert 'empty file (' not in s, "already patched"

old1 = 'throw new Error("Download failed: empty file");'
assert s.count(old1) == 1, "NO MATCH 1"
s = s.replace(old1, 'throw new Error("Download failed: empty file (" + (info.size || 0) + " bytes)");')

old2 = 'throw new Error("Download failed: server did not return media");'
assert s.count(old2) == 1, "NO MATCH 2"
s = s.replace(old2, '''let peek = "";
    try {
      const t = await FSG.readAsStringAsync(path, { encoding: FSG.EncodingType.UTF8, position: 0, length: 80 });
      peek = String(t).replace(/\\s+/g, " ");
    } catch (e) {}
    throw new Error("Download failed: not media (" + info.size + " bytes) " + peek);''')

# the throw for the empty file happens after the delete, so read size first
open(p, 'w').write(s)
print('patched')
