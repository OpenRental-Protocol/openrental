const el=()=>({innerHTML:"",textContent:"",value:"",disabled:false,hidden:false,dataset:{},addEventListener(){},setAttribute(){},appendChild(){},querySelectorAll(){return []},querySelector(){return el()}});
const els={};globalThis.document={getElementById:id=>id==="spec-src"?{textContent:"SPEC"}:(els[id]||(els[id]=el())),querySelectorAll:()=>[],createElement:()=>el(),addEventListener(){}};
globalThis.window={addEventListener(){},scrollTo(){}};globalThis.location={hash:""};globalThis.navigator={};
