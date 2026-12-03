import {gradeQuizAnswer} from './quiz-answer.mjs';
import {contentSecurityPolicy} from './content-security-policy.mjs';
import {isVersionedAsset} from './asset-cache.mjs';
import {homeStyleHash} from './public-file-data.mjs';
import {servePublicFile} from './public-files.mjs';
import { campaignAt } from './campaign.mjs';
import homepages from './campaign-pages.mjs';
import notFoundPage from './not-found-page.mjs';

const freshHeaders = {'Cache-Control':'no-store','CDN-Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};

// Country is evaluated at the edge; no IP address or location is stored or returned.
// The injectable clock supports boundary checks without a public date override.
async function routeRequest(request, env, now = Date.now()) {
    const url = new URL(request.url);
    const host = request.headers.get('host') || url.host;
    if (/^www\.mycybertutor\.com\.?(?::[0-9]+)?$/i.test(host)) {
      url.protocol = 'https:';
      url.hostname = 'mycybertutor.com';
      url.port = '';
      return new Response(null, {status:301, headers:{Location:url.href}});
    }
    // The Short prints this easy-to-type shortcut. Land directly in the Try stage.
    if (['/account-map', '/account-map/'].includes(url.pathname) && ['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, {status:302, headers:{Location:'/lessons/account-map/' + url.search + '#account-map'}});
    }
    if (url.pathname === '/api/quiz-answer') return gradeQuizAnswer(request);
    if (url.pathname === '/api/analytics-policy') {
      const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Vary':'Sec-GPC','X-Content-Type-Options':'nosniff'};
      if (request.method !== 'GET') return new Response(null,{status:405,headers:{...headers,Allow:'GET'}});
      // Sites dispatch can omit request.cf; Cloudflare supplies CF-IPCountry at ingress.
      const country = request.cf?.country ?? request.headers.get('CF-IPCountry');
      const automatic = country === 'US' && request.headers.get('Sec-GPC') !== '1';
      return new Response(JSON.stringify({mode:automatic?'us-opt-out':'opt-in',version:1}),{headers});
    }
    if (url.pathname.startsWith('/_campaign/')) {
      return new Response('Not found', {status:404, headers:freshHeaders});
    }
    if (url.pathname === '/api/campaign') {
      if (request.method !== 'GET') return new Response(null, {status:405, headers:{...freshHeaders, Allow:'GET'}});
      return Response.json(campaignAt(now), {headers:freshHeaders});
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      if (!['GET','HEAD'].includes(request.method)) return new Response(null, {status:405, headers:{...freshHeaders, Allow:'GET, HEAD'}});
      const {active} = campaignAt(now);
      const pageKey = active.featureId ?? String(active.day ?? 'evergreen');
      const html = homepages[pageKey];
      if (typeof html !== 'string') {
        console.error(JSON.stringify({event:'campaign_page_unavailable', page:pageKey}));
        return new Response('This page is temporarily unavailable. Please try again.', {status:503, headers:freshHeaders});
      }
      const headers = new Headers({...freshHeaders,'Content-Type':'text/html; charset=utf-8'});
      headers.set('X-MyCT-Campaign-Day', String(active.day ?? 'evergreen'));
      return new Response(request.method === 'HEAD' ? null : html, {status:200, headers});
    }
    const asset = await servePublicFile(request, env);
    const pageRequest = ['GET', 'HEAD'].includes(request.method) && !url.pathname.startsWith('/api/')
      && (!/\.[^/]+$/.test(url.pathname) || url.pathname.endsWith('.html'));
    if (asset.status !== 404 || !pageRequest) return asset;

    return new Response(request.method === 'HEAD' ? null : notFoundPage, {
      status:404, headers:{...freshHeaders, 'Content-Type':'text/html; charset=utf-8'}
    });
}

const revalidate = 'public, max-age=0, must-revalidate';
const securityHeaders = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'DENY'
};

export async function handleRequest(request, env, now = Date.now()) {
  const response = await routeRequest(request, env, now);
  const headers = new Headers(response.headers);
  const html = /^text\/html(?:;|$)/i.test(headers.get('Content-Type') || '');
  const url = new URL(request.url);
  for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
  const styleHash = html && (url.pathname === '/' || url.pathname === '/index.html') ? homeStyleHash : '';
  headers.set('Content-Security-Policy', contentSecurityPolicy(html, styleHash));
  headers.delete('Access-Control-Allow-Origin');
  if (html) {
    headers.set('Cache-Control', revalidate);
    headers.delete('CDN-Cache-Control');
    headers.delete('ETag');
    headers.delete('Last-Modified');
  } else if ((response.ok || response.status === 304) && !url.pathname.startsWith('/api/')) {
    headers.set('Cache-Control', isVersionedAsset(url)
      ? 'public, max-age=31536000, immutable' : revalidate);
  }
  return new Response(response.body, {status: response.status, headers});
}

export default { fetch(request, env) { return handleRequest(request, env); } };
