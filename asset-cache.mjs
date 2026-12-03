// The site uses ?v=entry1-style release tags, -v2 artwork, and three.r169.module.min.js.
const assetExtension = /\.(?:m?js|css|woff2?|ttf|otf|eot|avif|webp|png|jpe?g|gif|svg|ico)$/i;
const filenameVersion = /[._-](?:v\d+(?:\.\d+)*|r\d+|[a-f0-9]{8,64})(?=[._-]|$)/i;
const releaseTag = /^(?=[a-z0-9._-]*\d)[a-z0-9][a-z0-9._-]{0,127}$/i;

export function isVersionedAsset(url) {
  const filename = url.pathname.slice(url.pathname.lastIndexOf('/') + 1);
  if (!assetExtension.test(filename)) return false;
  if (filenameVersion.test(filename)) return true;
  const versions = url.searchParams.getAll('v');
  return versions.length === 1 && releaseTag.test(versions[0]);
}
