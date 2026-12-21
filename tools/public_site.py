"""Maintain and verify the static public-information datasets without a hospital database."""

import argparse
import gzip
import hashlib
import html
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import tempfile
from urllib.parse import unquote, urlsplit


BLOCK = re.compile(r'(<script\b[^>]*\bid="static-datasets"[^>]*>)(.*?)(</script>)', re.S)
CHOICE = re.compile(r'(<li><a data-dataset="([^"<>]+)"[^>]*>.*?</a><small>)(.*?)(</small></li>)', re.S)


def as_json(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def row_text(value):
    if value is None:
        return ''
    if isinstance(value, (dict, list, bool)):
        return json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    return str(value)


def public_path(root, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError(f'Path outside the public directory: {name}')
    return path


class LinkCheck(HTMLParser):
    def __init__(self, root, page):
        super().__init__()
        self.root = root
        self.page = page

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name not in ('src', 'href') or not value:
                continue
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path:
                continue
            target = (self.page.parent / unquote(url.path)).resolve()
            if not target.is_relative_to(self.root) or not (target.is_file() or (target / 'index.html').is_file()):
                raise ValueError(f'Invalid page asset/link in {self.page.name}: {value}')


class PublicSite:
    def __init__(self, root):
        self.root = Path(root).resolve()
        self.pages = {}
        self.datasets = {}
        self.labels = {}
        for path in sorted((self.root / 'sections').glob('*.html')):
            document = path.read_text(encoding='utf-8')
            match = BLOCK.search(document)
            if not match:
                raise ValueError(f'Missing dataset manifest: {path.name}')
            config = json.loads(match.group(2))
            self.pages[path] = {'document': document, 'config': config}
            self.labels.update(config['labels'])
            for dataset in config['datasets']:
                key = dataset['id']
                if key in self.datasets:
                    raise ValueError(f'Duplicate dataset: {key}')
                self.datasets[key] = (path, dataset)

    def __getitem__(self, key):
        return self.datasets[key][1]

    def add_before(self, key, dataset):
        path, _ = self.datasets[key]
        if dataset['id'] in self.datasets:
            raise ValueError(f'Duplicate dataset: {dataset["id"]}')
        page = self.pages[path]
        datasets = page['config']['datasets']
        position = next(i for i, existing in enumerate(datasets) if existing['id'] == key)
        datasets.insert(position, dataset)
        new_key = html.escape(dataset['id'], quote=True)
        title = html.escape(dataset['title'])
        choice = f'<li><a data-dataset="{new_key}" href="?dataset={new_key}">{title}</a><small>{dataset["total"]:,} 筆</small></li>'
        marker = f'<li><a data-dataset="{key}"'
        if marker not in page['document']:
            raise ValueError(f'Cannot find directory choice: {key}')
        page['document'] = page['document'].replace(marker, choice + marker, 1)
        page['document'] = re.sub(r'(選擇資料集 · )\d+( 個資料集與資源)',
                                  lambda m: f'{m[1]}{len(datasets)}{m[2]}', page['document'], count=1)
        self.datasets[dataset['id']] = (path, dataset)

    def replace_rows(self, key, rows, expected, *, columns=None, date=None):
        dataset = self[key]
        previous_columns = dataset['columns']
        if columns is None:
            columns = previous_columns
        if not columns:
            raise ValueError(f'Missing columns: {key}')
        filters = {}
        for index, _ in dataset['filters']:
            name = previous_columns[index]
            if name in columns:
                filters[columns.index(name)] = set()
        chunk_size = max(dataset['chunks'], default=6000)
        chunk_size = max(1, min(chunk_size, 7000))
        destination = public_path(self.root, f'data/{key}')
        destination.mkdir(parents=True, exist_ok=True)
        chunk_counts = []
        version = hashlib.sha256()
        pending = []
        count = 0
        with tempfile.TemporaryDirectory(prefix='.update-', dir=destination) as scratch:
            scratch = Path(scratch)
            def flush():
                if not pending:
                    return
                payload = as_json(pending).encode('utf-8')
                compressed = gzip.compress(payload, compresslevel=6, mtime=0)
                (scratch / f'{len(chunk_counts)}.json.gz').write_bytes(compressed)
                version.update(compressed)
                chunk_counts.append(len(pending))
                pending.clear()

            for row in rows:
                if not isinstance(row, (list, tuple)) or len(row) != len(columns):
                    raise ValueError(f'Row {count + 1} does not match {len(columns)} columns in {key}')
                for index, values in filters.items():
                    text = row_text(row[index]).strip()
                    if text:
                        values.add(text)
                pending.append(row)
                count += 1
                if len(pending) == chunk_size:
                    flush()
            flush()
            if expected is not None and count != expected:
                raise ValueError(f'{key}: required {expected} rows, generated {count}')
            for path in scratch.glob('*.json.gz'):
                path.replace(destination / path.name)
            for path in destination.glob('*.json.gz'):
                if not re.fullmatch(r'\d+\.json\.gz', path.name) or int(path.name.split('.')[0]) >= len(chunk_counts):
                    path.unlink()
        dataset.update(columns=columns, total=count, chunks=chunk_counts,
                       contentVersion=version.hexdigest(),
                       filters=[[index, sorted(values)] for index, values in filters.items() if 1 < len(values) <= 120])
        if date is not None:
            dataset['date'] = date

    def preview(self, dataset):
        parts = ['<noscript><p>下表顯示資料預覽。啟用 JavaScript 後，可使用搜尋、篩選、分頁及 CSV 匯出。</p>']
        if dataset['chunks']:
            first = public_path(self.root, f'data/{dataset["id"]}/0.json.gz')
            with gzip.open(first, 'rt', encoding='utf-8') as stream:
                rows = json.load(stream)[:4]
            columns = dataset['columns']
            headings = ''.join(f'<th scope="col">{html.escape(column)}</th>' for column in columns)
            parts.append(f'<div class="table-region"><table aria-label="資料預覽"><thead><tr>{headings}</tr></thead><tbody>')
            for row in rows:
                cells = ''.join(f'<td>{html.escape(row_text(row[index]) or "—") if index < len(row) else "—"}</td>'
                                for index in range(len(columns)))
                parts.append(f'<tr>{cells}</tr>')
            parts.append('</tbody></table></div>')
        parts.append('<ul class="downloads">')
        for link in dataset['links']:
            target = ('../' if link.get('local') else '') + link['url']
            label = link['label']
            attributes = ''
            if link.get('local'):
                filename = link['name']
                if link.get('compressed'):
                    filename += '.gz'
                    label += '（gzip 壓縮檔）'
                attributes = f' download="{html.escape(filename, quote=True)}"'
            parts.append(f'<li><a href="{html.escape(target, quote=True)}"{attributes}>{html.escape(label)}</a></li>')
        parts.append('</ul></noscript>')
        return ''.join(parts)

    def save(self):
        inventory = []
        for path, page in self.pages.items():
            datasets = {d['id']: d for d in page['config']['datasets']}
            def count_choice(match):
                dataset = datasets.get(html.unescape(match[2]))
                if dataset is None:
                    return match[0]
                count = f'{dataset["total"]:,} 筆' if dataset['total'] else match[3]
                return f'{match[1]}{count}{match[4]}'
            document = CHOICE.sub(count_choice, page['document'])
            document = re.sub(r'<noscript>.*?</noscript>', lambda _: self.preview(next(iter(datasets.values()))), document, count=1, flags=re.S)
            document, changed = BLOCK.subn(lambda match: match[1] + as_json(page['config']) + match[3], document, count=1)
            if changed != 1:
                raise ValueError(f'Cannot update manifest: {path}')
            path.write_text(document, encoding='utf-8', newline='\n')
            for dataset in datasets.values():
                inventory.append({
                    'id': dataset['id'], 'title': dataset['title'], 'page': f'sections/{path.name}',
                    'rows': dataset['total'], 'date': dataset['date'], 'license': dataset.get('license', ''),
                    'columns': dataset['columns'], 'chunks': dataset['chunks'], 'note': dataset.get('note', ''),
                    'links': dataset['links'],
                    **({'sourceHash': dataset['sourceHash']} if 'sourceHash' in dataset else {}),
                })
        (self.root / 'datasets.json').write_text(as_json(inventory) + '\n', encoding='utf-8')

    def validate(self, *, deep=False):
        unique_downloads = {}
        rows_total = 0
        shard_total = 0
        for key, (_, dataset) in self.datasets.items():
            if not re.fullmatch(r'[A-Za-z0-9_-]+', key):
                raise ValueError(f'Invalid dataset id: {key}')
            if sum(dataset['chunks']) != dataset['total']:
                raise ValueError(f'Invalid row totals: {key}')
            rows_total += dataset['total']
            directory = public_path(self.root, f'data/{key}')
            expected = {f'{i}.json.gz' for i in range(len(dataset['chunks']))}
            actual = {path.name for path in directory.glob('*.json.gz')}
            if expected != actual:
                raise ValueError(f'Invalid chunk list for {key}')
            for index, count in enumerate(dataset['chunks']):
                path = directory / f'{index}.json.gz'
                if path.stat().st_size < 18:
                    raise ValueError(f'Unreadable chunk: {key}/{index}')
                if deep:
                    with gzip.open(path, 'rt', encoding='utf-8') as stream:
                        rows = json.load(stream)
                    if len(rows) != count or any(not isinstance(row, list) for row in rows):
                        raise ValueError(f'Incorrect rows: {key}/{index}')
                shard_total += 1
            for link in dataset['links']:
                if not link.get('local'):
                    if not re.match(r'^https?://', link.get('url', '')):
                        raise ValueError(f'Invalid official URL: {key}')
                    continue
                path = public_path(self.root, link['url'])
                if not path.is_file():
                    raise ValueError(f'Missing download for {key}: {link["url"]}')
                unique_downloads[path] = link
        archive_index = self.root / 'downloads' / 'index.json'
        archives = json.loads(archive_index.read_text(encoding='utf-8')) if archive_index.exists() else []
        for record in archives:
            path = public_path(self.root, record['url'])
            if not path.is_file() or not re.fullmatch(r'[a-f0-9]{64}', record['sha256']):
                raise ValueError(f'Invalid indexed archive: {record["url"]}')
            if path in unique_downloads and record['sha256'] != unique_downloads[path].get('sha256'):
                raise ValueError(f'Conflicting archive checksums: {record["url"]}')
            unique_downloads[path] = record
        if deep:
            for path, link in unique_downloads.items():
                if not link.get('sha256'):
                    continue
                opener = gzip.open if link.get('compressed') else open
                with opener(path, 'rb') as stream:
                    if hashlib.file_digest(stream, 'sha256').hexdigest() != link['sha256']:
                        raise ValueError(f'Download digest mismatch: {path.name}')
        for path in [self.root / 'index.html', *self.pages]:
            LinkCheck(self.root, path).feed(path.read_text(encoding='utf-8'))
        public_files = [path for path in self.root.rglob('*') if path.is_file()]
        size = sum(path.stat().st_size for path in public_files)
        if size >= 1024 ** 3:
            raise ValueError(f'Public site exceeds the GitHub Pages 1 GiB size limit: {size} bytes')
        if any(path.stat().st_size >= 100 * 1024 ** 2 for path in public_files):
            raise ValueError('File exceeds the GitHub file-size limit')
        return {'datasets': len(self.datasets), 'rows': rows_total, 'chunks': shard_total,
                'verified_downloads': len(unique_downloads), 'archives': len(archives), 'files': len(public_files), 'bytes': size}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--site', type=Path, default=Path(__file__).resolve().parents[1] / 'public')
    subcommands = parser.add_subparsers(dest='command', required=True)
    validate = subcommands.add_parser('validate')
    validate.add_argument('--deep', action='store_true')
    subcommands.add_parser('inventory')
    update = subcommands.add_parser('replace-rows')
    update.add_argument('dataset')
    update.add_argument('rows', type=Path, help='UTF-8 JSON Lines file containing row arrays in the manifest column order')
    update.add_argument('--expected', type=int, required=True)
    update.add_argument('--date')
    args = parser.parse_args()
    site = PublicSite(args.site)
    if args.command == 'validate':
        print(json.dumps(site.validate(deep=args.deep), ensure_ascii=False))
    elif args.command == 'inventory':
        site.save()
    elif args.command == 'replace-rows':
        with args.rows.open(encoding='utf-8-sig') as stream:
            site.replace_rows(args.dataset, (json.loads(line) for line in stream if line.strip()), args.expected, date=args.date)
        site.save()
        print(json.dumps(site.validate(), ensure_ascii=False))


if __name__ == '__main__':
    main()
