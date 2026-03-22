#!/usr/bin/env python3
"""
Meta Ad Builder - Downloads YouTube videos and uploads them as Meta ad creatives.
Usage:
  python3 meta_ad_builder.py download --url URL --output PATH [--max-duration 180]
  python3 meta_ad_builder.py upload --account ACT_ID --file PATH --title TITLE
  python3 meta_ad_builder.py create-ad --account ACT_ID --ad-set-id ID --video-id ID ...
  python3 meta_ad_builder.py get-pages --account ACT_ID
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.request
import urllib.parse
import urllib.error

# Load env
def load_env():
    env_path = os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', '.env')
    env_path = os.path.abspath(env_path)
    env = {}
    if os.path.exists(env_path):
        with open(env_path) as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    k, v = line.split('=', 1)
                    env[k.strip()] = v.strip().strip('"').strip("'")
    return env

ENV = load_env()
ACCESS_TOKEN = ENV.get('META_ADS_ACCESS_TOKEN', '')
API_VERSION = ENV.get('META_GRAPH_API_VERSION', 'v22.0')
BASE_URL = f'https://graph.facebook.com/{API_VERSION}'


def meta_api(endpoint, method='GET', params=None, data=None, files=None):
    """Make a Meta Graph API request."""
    url = f'{BASE_URL}/{endpoint}'

    if method == 'GET':
        if params is None:
            params = {}
        params['access_token'] = ACCESS_TOKEN
        query = urllib.parse.urlencode(params)
        url = f'{url}?{query}'
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode())

    elif method == 'POST':
        if files:
            # Multipart upload for video files
            import mimetypes
            boundary = '----FormBoundary' + str(int(time.time()))
            body = b''

            if data:
                for key, val in data.items():
                    body += f'--{boundary}\r\n'.encode()
                    body += f'Content-Disposition: form-data; name="{key}"\r\n\r\n'.encode()
                    body += f'{val}\r\n'.encode()

            body += f'--{boundary}\r\n'.encode()
            body += f'Content-Disposition: form-data; name="access_token"\r\n\r\n'.encode()
            body += f'{ACCESS_TOKEN}\r\n'.encode()

            for field_name, file_path in files.items():
                filename = os.path.basename(file_path)
                mime_type = mimetypes.guess_type(file_path)[0] or 'video/mp4'
                body += f'--{boundary}\r\n'.encode()
                body += f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'.encode()
                body += f'Content-Type: {mime_type}\r\n\r\n'.encode()
                with open(file_path, 'rb') as f:
                    body += f.read()
                body += b'\r\n'

            body += f'--{boundary}--\r\n'.encode()

            req = urllib.request.Request(url, data=body, method='POST')
            req.add_header('Content-Type', f'multipart/form-data; boundary={boundary}')
        else:
            if data is None:
                data = {}
            data['access_token'] = ACCESS_TOKEN
            encoded = urllib.parse.urlencode(data).encode()
            req = urllib.request.Request(url, data=encoded, method='POST')
            req.add_header('Content-Type', 'application/x-www-form-urlencoded')

        try:
            with urllib.request.urlopen(req) as resp:
                return json.loads(resp.read().decode())
        except urllib.error.HTTPError as e:
            body = e.read().decode()
            try:
                return json.loads(body)
            except Exception:
                return {'error': {'message': body, 'code': e.code}}


def get_video_thumbnail(video_id):
    """Get the auto-generated thumbnail URL for an uploaded video."""
    try:
        result = meta_api(video_id, params={'fields': 'picture'})
        return result.get('picture', '')
    except Exception:
        return ''


def cmd_download(args):
    """Download a YouTube video via yt-dlp."""
    output_dir = os.path.dirname(args.output)
    if output_dir:
        os.makedirs(output_dir, exist_ok=True)

    cmd = [
        sys.executable, '-m', 'yt_dlp',
        '--js-runtimes', 'node',
        '--remote-components', 'ejs:github',
        '--format', 'bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080][ext=mp4]/best',
        '--merge-output-format', 'mp4',
        '--output', args.output,
        '--no-playlist',
        '--progress',
        args.url
    ]

    print(f'Downloading: {args.url}')
    print(f'Output: {args.output}')

    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f'ERROR: Download failed')
        print(result.stderr)
        sys.exit(1)

    if os.path.exists(args.output):
        size_mb = os.path.getsize(args.output) / (1024 * 1024)
        print(f'OK: Downloaded {size_mb:.1f} MB')

        if size_mb > 1000:
            print(f'WARNING: File is {size_mb:.0f} MB. Meta max is 4GB but large files upload slowly.')
    else:
        print('ERROR: Output file not found after download')
        sys.exit(1)


def cmd_upload(args):
    """Upload a video to Meta as an ad video."""
    if not os.path.exists(args.file):
        print(f'ERROR: File not found: {args.file}')
        sys.exit(1)

    size_mb = os.path.getsize(args.file) / (1024 * 1024)
    print(f'Uploading: {args.file} ({size_mb:.1f} MB)')
    print(f'Account: {args.account}')

    endpoint = f'{args.account}/advideos'
    data_fields = {'title': args.title}

    result = meta_api(endpoint, method='POST', data=data_fields, files={'source': args.file})

    if 'id' in result:
        video_id = result['id']
        print(f'OK: Video uploaded. ID: {video_id}')

        # Poll for processing status
        print('Waiting for video processing...', end='', flush=True)
        for i in range(60):  # 5 minutes max
            time.sleep(5)
            try:
                status = meta_api(video_id, params={'fields': 'status'})
                video_status = status.get('status', {})
                processing = video_status.get('video_status', 'processing')
                if processing == 'ready':
                    print(' READY')
                    print(f'VIDEO_ID={video_id}')
                    return
                elif processing == 'error':
                    print(f' ERROR: {video_status}')
                    sys.exit(1)
                print('.', end='', flush=True)
            except Exception:
                print('.', end='', flush=True)

        print(' TIMEOUT (video may still be processing)')
        print(f'VIDEO_ID={video_id}')
    else:
        print(f'ERROR: Upload failed: {json.dumps(result)}')
        sys.exit(1)


def cmd_create_ad(args):
    """Create an ad in a specified ad set."""
    print(f'Creating ad: {args.ad_name}')
    print(f'Ad Set: {args.ad_set_id}')
    print(f'Video: {args.video_id}')

    # Build the creative spec
    video_data = {
        'video_id': args.video_id,
        'title': args.headline,
        'message': args.primary_text,
        'call_to_action': {
            'type': args.cta,
            'value': {'link': args.url}
        },
        'link_description': args.description or ''
    }

    # Add thumbnail -- required by Meta for video ads
    if hasattr(args, 'image_hash') and args.image_hash:
        video_data['image_hash'] = args.image_hash
    else:
        thumb_url = get_video_thumbnail(args.video_id)
        if thumb_url:
            video_data['image_url'] = thumb_url
        else:
            print('WARNING: No thumbnail found. Meta requires image_hash or image_url for video ads.')

    object_story_spec = json.dumps({
        'page_id': args.page_id,
        'video_data': video_data
    })

    # Create the ad creative first
    creative_result = meta_api(f'{args.account}/adcreatives', method='POST', data={
        'name': f'Creative - {args.ad_name}',
        'object_story_spec': object_story_spec,
    })

    if 'id' not in creative_result:
        print(f'ERROR: Creative creation failed: {json.dumps(creative_result)}')
        sys.exit(1)

    creative_id = creative_result['id']
    print(f'Creative created: {creative_id}')

    # Create the ad
    ad_result = meta_api(f'{args.account}/ads', method='POST', data={
        'name': args.ad_name,
        'adset_id': args.ad_set_id,
        'creative': json.dumps({'creative_id': creative_id}),
        'status': args.status,
    })

    if 'id' in ad_result:
        print(f'OK: Ad created. ID: {ad_result["id"]}')
        print(f'AD_ID={ad_result["id"]}')
    else:
        print(f'ERROR: Ad creation failed: {json.dumps(ad_result)}')
        sys.exit(1)


def cmd_get_pages(args):
    """Get Facebook Pages associated with the ad account."""
    # Get pages the user manages
    result = meta_api('me/accounts', params={'fields': 'id,name,category', 'limit': 50})
    pages = result.get('data', [])
    if pages:
        print(f'Found {len(pages)} pages:')
        for p in pages:
            print(f'  {p["id"]} | {p["name"]} | {p.get("category", "?")}')
    else:
        # Try via ad account
        result2 = meta_api(f'{args.account}/promote_pages', params={'fields': 'id,name'})
        pages2 = result2.get('data', [])
        if pages2:
            print(f'Found {len(pages2)} promotable pages:')
            for p in pages2:
                print(f'  {p["id"]} | {p["name"]}')
        else:
            print('No pages found. You may need to specify the Page ID manually.')


def main():
    parser = argparse.ArgumentParser(description='Meta Ad Builder')
    sub = parser.add_subparsers(dest='command')

    # Download
    dl = sub.add_parser('download')
    dl.add_argument('--url', required=True)
    dl.add_argument('--output', required=True)
    dl.add_argument('--max-duration', type=int, default=180)

    # Upload
    up = sub.add_parser('upload')
    up.add_argument('--account', required=True)
    up.add_argument('--file', required=True)
    up.add_argument('--title', required=True)

    # Create Ad
    ca = sub.add_parser('create-ad')
    ca.add_argument('--account', required=True)
    ca.add_argument('--ad-set-id', required=True)
    ca.add_argument('--video-id', required=True)
    ca.add_argument('--page-id', required=True)
    ca.add_argument('--ad-name', required=True)
    ca.add_argument('--primary-text', required=True)
    ca.add_argument('--headline', required=True)
    ca.add_argument('--description', default='')
    ca.add_argument('--cta', default='SHOP_NOW')
    ca.add_argument('--url', required=True)
    ca.add_argument('--status', default='PAUSED')

    # Get Pages
    gp = sub.add_parser('get-pages')
    gp.add_argument('--account', required=True)

    args = parser.parse_args()

    if args.command == 'download':
        cmd_download(args)
    elif args.command == 'upload':
        cmd_upload(args)
    elif args.command == 'create-ad':
        cmd_create_ad(args)
    elif args.command == 'get-pages':
        cmd_get_pages(args)
    else:
        parser.print_help()


if __name__ == '__main__':
    main()
