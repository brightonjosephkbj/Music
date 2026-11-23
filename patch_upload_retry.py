# Patch: retry HF uploads when the connection drops (SSL EOF etc).

path = "publish_expo_update.py"
s = open(path).read()

old = '''def upload_to_hf(local_path, remote_path, hf_token):
    api = HfApi(token=hf_token)
    api.upload_file(
        path_or_fileobj=local_path,
        path_in_repo=remote_path,
        repo_id=HF_REPO,
        repo_type=HF_REPO_TYPE,
    )
    return'''

new = '''def upload_to_hf(local_path, remote_path, hf_token):
    import time
    import httpx
    api = HfApi(token=hf_token)
    attempts = 5
    for n in range(1, attempts + 1):
        try:
            api.upload_file(
                path_or_fileobj=local_path,
                path_in_repo=remote_path,
                repo_id=HF_REPO,
                repo_type=HF_REPO_TYPE,
            )
            break
        except (httpx.TransportError, ConnectionError, TimeoutError) as e:
            # Only network-level errors are retried. Auth/permission errors
            # (401/403/404) are different exception types and fail immediately.
            if n == attempts:
                raise
            wait = 3 * n
            print(f"  upload failed ({type(e).__name__}), retry {n}/{attempts - 1} in {wait}s ...")
            time.sleep(wait)
    return'''

assert s.count(old) == 1, "upload_to_hf anchor not found exactly once"
s = s.replace(old, new)
open(path, "w").write(s)

import ast
ast.parse(s)
print("patched OK")
