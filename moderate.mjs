// Private operator CLI. Never expose this connection, queue or ID to the game.
import pg from 'pg';
const [action,id]=process.argv.slice(2);
const url=process.env.BLOKORIA_DATABASE_URL;
if(!url||!['list','dismiss','restrict','lift'].includes(action)||
   (action!=='list'&&!/^[a-f0-9-]{36}$/.test(id||''))){
 console.error('Ustaw BLOKORIA_DATABASE_URL. Użycie: node moderate.mjs list | dismiss ID | restrict ID | lift ID');
 process.exit(2);
}
const db=new pg.Client({connectionString:url,connectionTimeoutMillis:4000,statement_timeout:5000});
try{
 await db.connect();
 const now=Date.now();
 if(action==='list'){
  const {rows}=await db.query(`SELECT id,room,category,evidence,created,status,until_ms,
    target IS NOT NULL AS known FROM blokoria_reports
    WHERE (status='open' AND created>$1) OR until_ms>$2 ORDER BY created`,[now-30*86400000,now]);
  for(const row of rows)console.log(JSON.stringify({...row,created:new Date(+row.created).toISOString(),
    until_ms:+row.until_ms?new Date(+row.until_ms).toISOString():null}));
  console.log('Liczba spraw:',rows.length);
 }else{
  const result=await db.query(`UPDATE blokoria_reports SET status=$2,until_ms=$3 WHERE id=$1
    AND status=$4 AND ($2<>'restricted' OR (target IS NOT NULL AND category<>'build'))
    AND (created>$5 OR until_ms>$6)`,
    [id,action==='restrict'?'restricted':action==='lift'?'lifted':'dismissed',
     action==='restrict'?now+86400000:0,action==='lift'?'restricted':'open',now-30*86400000,now]);
  if(!result.rowCount)throw Error();
  console.log('Zapisano decyzję.');
 }
}catch{
 console.error('Nie potwierdzono operacji. Sprawdź dostęp i stan sprawy. Zgłoszenie miejsca nie wystarcza do ograniczenia postaci.');
 process.exitCode=1;
}finally{await db.end()}
