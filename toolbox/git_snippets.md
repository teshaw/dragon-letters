
```bash
git log --no-merges --since="2026-11-01" --until="2026-12-12" \
  --pretty=format:"%h | %ad | %an | %s" --date=short --stat > commits.txt
```