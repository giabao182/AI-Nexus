import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ownerConfig} from '../src/owner.mjs';
import {prepareDataDirectory} from '../src/server.mjs';
import {NexusStore} from '../src/store.mjs';

const KEY=randomBytes(32).toString('base64url');
const cfg={NEXUS_REQUIRE_OWNER:'1',NEXUS_ORIGIN:'https://nexus.example.test',NEXUS_OWNER_KEY:KEY};
function temp(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),'nexus-deploy-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;}

test('deployed service refuses to boot without owner credentials',()=>{
  assert.throws(()=>ownerConfig({NEXUS_REQUIRE_OWNER:'1'}),/Owner authentication/);
  assert.throws(()=>ownerConfig({NEXUS_REQUIRE_OWNER:'true'}));
  assert.ok(ownerConfig(cfg));
  const r=spawnSync(process.execPath,[fileURLToPath(new URL('../src/server.mjs',import.meta.url))],{
    env:{PATH:process.env.PATH,NEXUS_REQUIRE_OWNER:'1'},encoding:'utf8',timeout:5000
  });
  assert.notEqual(r.status,0);
  assert.match(r.stderr,/Owner authentication is required/);
});
test('deployment requires an absolute private state directory outside the source tree',t=>{
  const d=temp(t),location=path.join(d,'state');
  assert.throws(()=>prepareDataDirectory(cfg),/DATA_DIR required/);
  const inside=fs.mkdtempSync(fileURLToPath(new URL('../test-state-',import.meta.url)));
  try{assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:inside}),/outside the source tree/);}finally{fs.rmdirSync(inside);}
  assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:'relative'}),/absolute/);
  assert.equal(prepareDataDirectory({...cfg,NEXUS_DATA_DIR:location}),location);
  assert.equal(fs.statSync(location).mode&0o777,0o700);
  fs.chmodSync(location,0o755);
  assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:location}),/private/);
});
test('deployment refuses directory symlinks, permissive files and DB symlinks',t=>{
  const d=temp(t),real=path.join(d,'private'),link=path.join(d,'alias');
  fs.mkdirSync(real,{mode:0o700});
  fs.symlinkSync(real,link);
  assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:link}),/private/);
  const db=path.join(real,'nexus.sqlite');
  fs.writeFileSync(db,'synthetic',{mode:0o644});
  assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:real}),/Unsafe SQLite/);
  fs.unlinkSync(db);
  fs.symlinkSync(path.join(d,'target'),db);
  assert.throws(()=>prepareDataDirectory({...cfg,NEXUS_DATA_DIR:real}),/Unsafe SQLite/);
});
test('synthetic state survives closing and reopening in separate directory',t=>{
  const location=prepareDataDirectory({...cfg,NEXUS_DATA_DIR:path.join(temp(t),'private')});
  const db=path.join(location,'nexus.sqlite');
  let store=new NexusStore(db,{seed:false});
  const session=store.create('Synthetic persistence');
  store.close();
  fs.chmodSync(db,0o600);
  assert.equal(prepareDataDirectory({...cfg,NEXUS_DATA_DIR:location}),location);
  store=new NexusStore(db,{seed:false});
  try{assert.equal(store.get(session.id).title,'Synthetic persistence');}finally{store.close();}
});
