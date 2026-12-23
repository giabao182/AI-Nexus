import {createHash, randomBytes, timingSafeEqual} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest();
const COOKIE='__Host-nexus-session';
const TTL=12*60*60*1000;
const WINDOW=60*1000;
export function ownerConfig(env=process.env){
  if(env.NEXUS_REQUIRE_OWNER!==undefined&&!['0','1'].includes(env.NEXUS_REQUIRE_OWNER))throw Error('NEXUS_REQUIRE_OWNER must be 0 or 1');
  if(!env.NEXUS_ORIGIN&&!env.NEXUS_OWNER_KEY){
    if(env.NEXUS_REQUIRE_OWNER==='1')throw Error('Owner authentication is required for this deployment');
    return null; // local synthetic development only
  }
  let url;
  try{url=new URL(env.NEXUS_ORIGIN);}catch{throw Error('NEXUS_ORIGIN must be an exact HTTPS origin');}
  if(url.protocol!=='https:'||url.origin!==env.NEXUS_ORIGIN||url.username||url.password)
    throw Error('NEXUS_ORIGIN must be an exact HTTPS origin');
  if(!/^[A-Za-z0-9_-]{43}$/.test(env.NEXUS_OWNER_KEY||'')||Buffer.from(env.NEXUS_OWNER_KEY,'base64url').length!==32)
    throw Error('NEXUS_OWNER_KEY must be a generated 32-byte base64url key');
  return {origin:url.origin,host:url.host,keyDigest:hash(env.NEXUS_OWNER_KEY)};
}
export function createOwner(config,{clock=Date.now}={}){
  const sessions=new Map();
  let failures=0,windowStart=clock();
  function prune(){for(const [token,expires] of sessions)if(expires<=clock())sessions.delete(token);}
  function sessionToken(req){
    const values=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
    if(values.length!==1)return '';
    const token=values[0].slice(COOKIE.length+1);
    return /^[A-Za-z0-9_-]{43}$/.test(token)?token:'';
  }
  return {
    authenticated(req){prune();const token=sessionToken(req);return !!token&&sessions.has(hash(token).toString('hex'));},
    login(key){
      if(clock()-windowStart>=WINDOW){failures=0;windowStart=clock();}
      if(failures>=5)return {status:429,error:'LOGIN_THROTTLED'};
      if(typeof key!=='string'||key.length!==43||!timingSafeEqual(hash(key),config.keyDigest)){
        failures++;return {status:401,error:'INVALID_OWNER_KEY'};
      }
      failures=0;prune();
      while(sessions.size>=4)sessions.delete(sessions.keys().next().value);
      const token=randomBytes(32).toString('base64url');
      sessions.set(hash(token).toString('hex'),clock()+TTL);
      return {status:200,cookie:COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+TTL/1000};
    },
    logout(req){const token=sessionToken(req);if(token)sessions.delete(hash(token).toString('hex'));return COOKIE+'=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';}
  };
}
