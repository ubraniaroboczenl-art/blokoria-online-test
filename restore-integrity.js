'use strict';
// Detect changes in the isolated database between import and cutover.
// Keep only one digest, with no second copy of wallet or identity data.
// The moderator's approvals are intentionally outside this inventory.
const tables=[
 'blokoria_restore_guard','blokoria_player_progress','blokoria_device_bindings',
 'blokoria_blocks','blokoria_reports','blokoria_room_saves',
 'blokoria_link_codes','blokoria_recovery_keys'
];
// Hash rows separately so the aggregate holds just 32 bytes per row.
// Sort by digest and bind each digest to its table, regardless of row order.
const inventory=tables.map(name=>
 `SELECT sha256(convert_to('${name}:'||to_jsonb(r)::text,'UTF8')) AS part FROM ${name} r`
).join(' UNION ALL ');
const fingerprint=`SELECT sha256(string_agg(part,''::bytea ORDER BY part)) FROM (${inventory}) AS parts`;

async function prepare(db){
 await db.query('CREATE TABLE blokoria_restore_integrity (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), imported bytea NOT NULL)');
 await db.query("SET LOCAL bytea_output='hex'");
 await db.query('INSERT INTO blokoria_restore_integrity(imported) '+fingerprint);
}
async function lock(db){
 await db.query('LOCK TABLE '+tables.join(',')+',blokoria_restore_integrity IN SHARE MODE NOWAIT');
}
async function check(db,activate){
 await db.query("SET LOCAL bytea_output='hex'");
 const result=await db.query(`SELECT imported=(${fingerprint}) AS intact
  FROM blokoria_restore_integrity WHERE singleton`);
 if(result.rows[0]?.intact!==true)throw Error('Restored data changed during quarantine. Repeat the import.');
 if(activate)await db.query('DELETE FROM blokoria_restore_integrity');
}
module.exports={prepare,lock,check};
