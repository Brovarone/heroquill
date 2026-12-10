const fs=require('fs');
const html=fs.readFileSync('CLAUDE/Sito/Talenti.html','utf8');
const titles=[];
const re=/id="hctab\d+"[^>]*>\s*<h1[^>]*class="text-center title"[^>]*>([^<]+)<\/h1>/g;
let m;
while((m=re.exec(html))!==null){titles.push(m[1].trim());}
console.log('Tab titoli nell\'HTML:',titles.length);
titles.sort().forEach(t=>console.log('  ',t));
