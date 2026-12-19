export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({error:"Méthode non autorisée."}); }
  const token = process.env.NOTION_TOKEN;
  const ds = process.env.PROSPECTS_DATA_SOURCE_ID;
  if (!token || !ds) return res.status(500).json({error:"Configuration Notion manquante."});
  const b = req.body || {};
  const clean = (v,n=500) => typeof v === "string" ? v.trim().slice(0,n) : "";
  const services = {"Polissage / lustrage complet":"Polissage & lustrage","Rénovation peinture":"Rénovation peinture","Rénovation des phares":"Rénovation des phares","Je ne sais pas encore":"Je ne sais pas encore"};
  const vehicles = {"Berline":"Berline","SUV / 4x4":"SUV/4x4","Pick-up":"Pick-up","Minibus / utilitaire":"Minibus/utilitaire","Autre type":"Autre"};
  const intents = {"Je suis prêt(e) à réserver":"Prêt(e) à réserver","Je souhaite d'abord discuter avec LCP":"Discuter avec LCP","Je ne suis pas encore décidé(e)":"Pas encore décidé(e)"};
  const problemsAllowed = new Set(["Peinture terne ou sans éclat","Micro-rayures sur la carrosserie","Rayures profondes ou peinture abîmée","Phares jaunis ou opaques","Véhicule accidenté ou carrosserie en mauvais état"]);
  const delays = new Set(["Cette semaine","Dans les deux prochaines semaines","Dans le courant du mois","Plus tard","Je me renseigne simplement"]);
  const service=services[clean(b.service)], vehicle=vehicles[clean(b.vehicle)], delay=clean(b.delay), intent=intents[clean(b.intent)];
  const problems=Array.isArray(b.problems)?[...new Set(b.problems.map(v=>clean(v,160)).filter(v=>problemsAllowed.has(v)))]:[];
  if(!service||!vehicle||!delays.has(delay)||!intent||!problems.length) return res.status(400).json({error:"Certaines réponses sont manquantes ou invalides."});
  const stamp=new Date().toISOString().replace("T"," ").slice(0,16);
  const properties={
    "Prospect":{title:[{text:{content:`Demande prospect LCP — ${stamp} UTC`}}]},
    "Service recherché":{select:{name:service}},
    "Détails des problèmes":{multi_select:problems.map(name=>({name}))},
    "Type de véhicule":{select:{name:vehicle}},
    "Délai souhaité":{select:{name:delay}},
    "Intention":{select:{name:intent}}
  };
  try {
    const r=await fetch("https://api.notion.com/v1/pages",{method:"POST",headers:{Authorization:`Bearer ${token}`,"Notion-Version":process.env.NOTION_VERSION||"2025-09-03","Content-Type":"application/json"},body:JSON.stringify({parent:{type:"data_source_id",data_source_id:ds},properties})});
    const data=await r.json();
    if(!r.ok){console.error("Notion Prospects:",r.status,data);return res.status(502).json({error:"Notion n’a pas accepté l’enregistrement."});}
    return res.status(201).json({ok:true,id:data.id});
  } catch(e) { console.error(e); return res.status(500).json({error:"Erreur lors de l’enregistrement."}); }
}
