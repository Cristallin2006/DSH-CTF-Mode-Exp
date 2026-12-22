/** Configurable material-size limits shared by skill delivery and CTF skill admission. */
const DEFAULT_SKILL_BUNDLE_BYTES=131072; // 128 KiB specialist/required-skill bundle
const DEFAULT_MATERIAL_FILE_BYTES=131072; // 128 KiB per rendered/required material file
const ENV_SKILL_BUNDLE='DSH_SKILL_BUNDLE_LIMIT_BYTES';
const ENV_CTF_TOTAL='DSH_CTF_TOTAL_LIMIT_BYTES';
const ENV_MATERIAL_FILE='DSH_SKILL_MATERIAL_FILE_LIMIT_BYTES';

function positiveInt(name,fallback){
  const raw=process.env[name];
  if(raw===undefined||raw==='')return fallback;
  if(!/^\d+$/.test(String(raw).trim()))return fallback;
  const value=Number(String(raw).trim());
  return Number.isSafeInteger(value)&&value>0?value:fallback;
}

export const skillBundleLimitBytes=()=>positiveInt(ENV_SKILL_BUNDLE,DEFAULT_SKILL_BUNDLE_BYTES);
export const ctfTotalLimitBytes=()=>positiveInt(ENV_CTF_TOTAL,skillBundleLimitBytes()*2);
export const materialFileLimitBytes=()=>positiveInt(ENV_MATERIAL_FILE,DEFAULT_MATERIAL_FILE_BYTES);
export const formatKib=bytes=>`${Math.max(1,Math.round(bytes/1024))} KiB`;
export const bundleLimitEnvHint=`${ENV_SKILL_BUNDLE} / ${ENV_CTF_TOTAL} / ${ENV_MATERIAL_FILE}`;
