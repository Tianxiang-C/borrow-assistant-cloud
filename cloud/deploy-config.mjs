// Build-only configuration. No runtime secrets, production identifiers or data in source.
export function productionConfig(env){
 const name=env.BORROW_WORKER_NAME,db=env.BORROW_D1_NAME,id=env.BORROW_D1_ID;
 if(typeof name!=="string"||!/^[a-z0-9][a-z0-9-]{0,62}$/.test(name))throw Error("invalid or missing BORROW_WORKER_NAME");
 if(typeof db!=="string"||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(db))throw Error("invalid or missing BORROW_D1_NAME");
 if(typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)||/^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(id))throw Error("invalid or missing BORROW_D1_ID");
 return {name,main:"worker.mjs",compatibility_date:"2026-11-22",workers_dev:true,keep_vars:true,triggers:{crons:["0,30 0-13,23 * * *"]},d1_databases:[{binding:"DB",database_name:db,database_id:id}]};
}
