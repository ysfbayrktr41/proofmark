/**
 * Names that must match by name. A language model finds "Java" and "JavaScript"
 * similar; a recruiter does not. Format: canonical | alias, alias | what it implies.
 */
const TABLE = `
react | react.js, reactjs |
react native | | mobile
next.js | nextjs | react, javascript
vue | vue.js, nuxt | javascript
angular | | typescript
svelte | sveltekit | javascript
javascript | es6 |
typescript | | javascript
node.js | nodejs, express.js | javascript
html | html5 |
css | css3, sass, tailwind |
java | |
spring boot | spring | java
kotlin | |
jetpack compose | | android, kotlin
android | | mobile
ios | swiftui, uikit | mobile
swift | swiftui | ios
flutter | dart | mobile
python | |
django | | python
flask | | python, api
fastapi | | python, api
pandas | numpy | python
pytorch | | deep learning, python
tensorflow | keras | deep learning, python
scikit-learn | sklearn | python, machine learning
deep learning | neural networks, neural network | machine learning
machine learning | |
go | golang |
rust | |
c++ | |
c# | .net, asp.net |
php | laravel, symfony |
ruby | rails, ruby on rails |
scala | |
matlab | |
sql | | relational databases
relational databases | relational database |
postgresql | postgres | sql, relational databases
mysql | mariadb | sql, relational databases
sql server | mssql | sql, relational databases
supabase | | postgresql, sql, relational databases
oracle | pl/sql | sql, relational databases
mongodb | | nosql
redis | | nosql
nosql | |
graphql | | api
rest | restful | api
api | apis |
docker | podman | containers
kubernetes | k8s, helm | containers, container orchestration
container orchestration | |
containers | containerisation, containerization, container |
terraform | | infrastructure as code
ansible | | infrastructure as code
infrastructure as code | |
aws | amazon web services, ec2, s3, lambda | cloud
azure | | cloud
google cloud | gcp | cloud
cloud | |
github actions | gitlab ci, jenkins, circleci | ci/cd
ci/cd | continuous integration, ci pipeline |
git | github, gitlab | version control
version control | |
linux | debian, ubuntu, red hat, centos |
active directory | group policy, group policies | windows
powershell | | scripting
bash | shell scripts, shell scripting | scripting
scripting | |
windows | |
proxmox | vmware, hyper-v, virtualbox | virtualisation
virtualisation | virtualization, virtual machines |
wireshark | | networking
ccna | cisco | networking
networking | tcp/ip |
splunk | | siem
wazuh | | siem
siem | |
ghidra | ida pro | reverse engineering
reverse engineering | |
iso 27001 | |
selenium | | test automation
playwright | cypress | test automation
test automation | automated testing, automated tests |
jmeter | gatling, k6 | performance testing
performance testing | load testing |
istqb | |
jira | | bug tracking
bug tracking | |
postman | |
tableau | | dashboards
power bi | | dashboards
looker | | dashboards
dashboards | dashboard |
excel | spreadsheets, spreadsheet |
spark | pyspark |
hadoop | |
kafka | rabbitmq | message queues
message queues | message queue |
airflow | |
snowflake | |
bigquery | | google cloud
sap | |
salesforce | |
figma | |
photoshop | |
lightroom | |
illustrator | |
autocad | |
solidworks | |
google ads | | paid advertising
paid advertising | |
seo | search engine optimisation, search engine optimization |
mailchimp | | email marketing
email marketing | |
make | make.com |
n8n | zapier |
retrieval-augmented generation | rag, retrieval augmented generation, vector database, vector search |
computer vision | image classification, object detection, opencv |
reinforcement learning | |
unity | |
unreal engine | |
dna sequencing | |
`;

/** Ordinary words that are also product names: only match with their capital letter. */
const NEEDS_CAPITAL = new Set(["go", "make", "rest", "spring", "swift", "rust", "spark", "excel", "unity", "oracle", "express.js", "rag", "lambda", "windows", "helm", "dart"]);

/** Fields rather than products: a CV can prove these without using the word. */
const FIELDS = new Set(["mobile", "deep learning", "machine learning", "relational databases", "nosql", "api", "containers", "container orchestration", "infrastructure as code", "cloud", "ci/cd", "version control", "scripting", "virtualisation", "networking", "siem", "reverse engineering", "test automation", "performance testing", "bug tracking", "dashboards", "message queues", "paid advertising", "seo", "email marketing", "retrieval-augmented generation", "computer vision", "reinforcement learning"]);
export const isField = (name: string) => FIELDS.has(name);

type Term = { pattern: RegExp; names: string[]; length: number };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const cap = (s: string) => `(?:${escape(s[0].toUpperCase() + s.slice(1))}|${escape(s.toUpperCase())})`;

const TERMS: Term[] = TABLE.trim()
  .split("\n")
  .flatMap((row) => {
    const [name, aliases = "", implied = ""] = row.split("|").map((x) => x.trim());
    const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
    return [name, ...list(aliases)].map((spelling) => ({
      names: [name, ...list(implied)],
      length: spelling.length,
      pattern: new RegExp(
        `(?<![\\p{L}\\d+#.])${NEEDS_CAPITAL.has(spelling) ? cap(spelling) : escape(spelling)}(?![\\p{L}\\d+#])`,
        NEEDS_CAPITAL.has(spelling) ? "gu" : "giu",
      ),
    }));
  })
  .sort((a, b) => b.length - a.length);

/** Named skills in a text. Longest names win, so "React Native" is not also "React". */
export function findTerms(text: string): { named: Set<string>; implied: Set<string> } {
  const named = new Set<string>();
  const implied = new Set<string>();
  let rest = text;
  for (const { pattern, names } of TERMS) {
    const next = rest.replace(pattern, (m) => " ".repeat(m.length));
    if (next === rest) continue;
    rest = next;
    named.add(names[0]);
    names.forEach((n) => implied.add(n));
  }
  return { named, implied };
}

const LANGUAGES =
  /\b(english|german|french|spanish|italian|portuguese|dutch|polish|turkish|russian|ukrainian|swedish|norwegian|danish|finnish|estonian|latvian|lithuanian|czech|slovak|slovenian|croatian|serbian|hungarian|romanian|bulgarian|greek|arabic|chinese|mandarin|japanese|korean|hindi)\b/gi;

const LEVELS: [RegExp, number][] = [
  [/\bnative|mother tongue/i, 7],
  [/\bC2\b|bilingual/i, 6],
  [/\bC1\b|fluent|excellent|proficient|advanced/i, 5],
  [/\bB2\b|professional|good|strong|upper.intermediate/i, 4],
  [/\bB1\b|intermediate|conversational/i, 3],
  [/\bA2\b|\bbasic/i, 2],
  [/\bA1\b|beginner/i, 1],
];
const levelIn = (text: string) => LEVELS.find(([p]) => p.test(text))?.[1];
const languagesIn = (text: string) => [...text.matchAll(LANGUAGES)].map((m) => ({ name: m[0].toLowerCase(), at: m.index }));

/** Spoken languages the ad asks for, with the lowest acceptable level. */
export function languagesAsked(requirement: string): { name: string; level: number }[] {
  const level = levelIn(requirement) ?? 3;
  return languagesIn(requirement).map(({ name }) => ({ name, level }));
}

/** Languages a CV line states. The level is the one written before the next language. */
export function languagesStated(line: string): Map<string, number | undefined> {
  const found = languagesIn(line);
  return new Map(
    found.map(({ name, at }, i) => [name, levelIn(line.slice(at, found[i + 1]?.at)) ?? (found.length === 1 ? levelIn(line) : undefined)]),
  );
}
