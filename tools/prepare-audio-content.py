"""Author the starter Hinglish voice catalog from the legacy caption list."""
import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
roles={
"backbencher":["Backbencher",0,-2,"dry"],"ghost":["Attendance Ghost",-1,-5,"echo"],
"bro":["Bro.exe",2,2,"bright"],"principal":["Principal Supreme",-1,-8,"dark"],
"professor":["Professor Teleport",0,-4,"dry"],"pt":["PT Sir",3,-2,"bright"],
"topper":["The Topper",2,3,"bright"],"mom":["Mom Bot 3000",1,0,"robot"],
"samosa":["Samosa Goblin",3,7,"bright"],"narrator":["Narrator",-1,-2,"dry"],
"hod":["HOD",-2,-9,"echo"],"demon":["Procrastination Demon",-4,-7,"dark"],
"overthinking":["Overthinking Monster",0,1,"echo"]}
source=json.loads((root/"tools/voice-lines.json").read_text())
owners=["backbencher","narrator","bro","principal","narrator","backbencher","backbencher","backbencher","bro","backbencher","backbencher","principal","narrator","narrator","ghost","narrator","narrator","principal"]
ids="slip-intro ghost-warning samosa-intro bell-warning respawn hide unhide box-place box-pickup chai slip-find time-glitch checkpoint door-unlock present exit-attendance exit-samosa exit-bell".split()
lines={k:dict(role=r,subtitle=t,speech=t,chapter=[0,0,1,2,None,None,None,None,None,None,0,2,None,2,0,0,1,2][i]) for i,(k,r,t) in enumerate(zip(ids,owners,source))}
lines["present"]["speech"]="Present, sir!"
extra=[
("desk-bro","bro","Bhai tu chal, kuch nahi hoga.","भाई तू चल, कुछ नहीं होगा।",1),
("desk-reply","backbencher","Abe, tere ‘kuch nahi hoga’ ke chakkar mein hi mere L lagte hain!","अबे, तेरे कुछ नहीं होगा के चक्कर में ही मेरे एल लगते हैं!",1),
("desk-narrator","narrator","Aur isi ko kehte hain dosti.","और इसी को कहते हैं दोस्ती।",1),
("save-bro","bro","Bhai, progress ho rahi hai! Ghar pe bataun?","भाई, प्रोग्रेस हो रही है! घर पे बताऊँ?",None),
("save-ghost","ghost","Chal, zindagi mein pehli baar kuch achieve kiya.","चल, ज़िंदगी में पहली बार कुछ अचीव किया।",None),
("save-principal","principal","Yeh checkpoint hai, promotion letter nahi.","ये चेकपॉइंट है, प्रमोशन लेटर नहीं।",2),
("achievement-casualty","narrator","Tutorial mein hi nipat gaya? Legendary.","ट्यूटोरियल में ही निपट गया? लेजेंडरी।",0),
("achievement-comeback","ghost","Aayein? Tu pass kaise ho gaya?","आएँ? तू पास कैसे हो गया?",2),
("ghost-whisper","ghost","Roll number bata, bhai.","रोल नंबर बता, भाई।",0),
("samosa-laugh","samosa","Heh heh! Pakad ke dikha!","हे हे! पकड़ के दिखा!",1),
("boss-enter","principal","Silence! Aaj main khud bell bajaunga.","साइलेंस! आज मैं खुद बेल बजाऊँगा।",2),
("idle-roast","narrator","Bhai, AFK hai ya zindagi se resign kar diya?","भाई, ए एफ के है या ज़िंदगी से रिज़ाइन कर दिया?",None),
("locker-principal","principal","ID card kahan hai?!","आई डी कार्ड कहाँ है?!",0),
("locker-player","backbencher","Abe, sir?!","अबे, सर?!",0),
("ending-75","ghost","Bhai, finally 75% ho gayi. Tere peeche bhaagte-bhaagte meri khud ki attendance short ho gayi.","भाई, फ़ाइनली पचहत्तर परसेंट हो गई। तेरे पीछे भागते भागते मेरी खुद की अटेंडेंस शॉर्ट हो गई।",2),
("ending-reply","backbencher","Toh ab picha chhodega?","तो अब पीछा छोड़ेगा?",2),
("ending-bye","ghost","Haan bhai. Ab placement wale bhoot se mil. Best of luck, berozgaar.","हाँ भाई। अब प्लेसमेंट वाले भूत से मिल। बेस्ट ऑफ़ लक, बेरोज़गार।",2),
("ending-round","ghost","ABEY BSDK, ROUND TWO!","अबे बी एस डी के! राउंड टू!",2),
("ending-round-clean","ghost","ABEY, ROUND TWO!","अबे! राउंड टू!",2),
("ending-panic","backbencher","ABE TERI MAA KI—","अबे तेरी माँ की!",2),
("ending-panic-clean","backbencher","ABE YAAR—","अबे यार!",2),
("ending-cancelled","narrator","Academic comeback cancelled.","अकैडेमिक कमबैक कैंसल्ड।",2),
("preview-professor","professor","Late again? Amazing. At least your timing is consistent.","Late again? Amazing. At least your timing is consistent.",None),
("preview-pt","pt","Ground ke do round. Double time!","Ground kay doh round. Double time!",None),
("preview-topper","topper","Ninety-nine? Ma'am, where did I lose that mark?","Ninety-nine? Ma'am, where did I lose that mark?",None),
("preview-mom","mom","Beta, khaana khaya? Answer the phone!","Bayta, khaana khaaya? Answer the phone!",None),
("preview-hod","hod","Submit form seventeen to request permission for form eighteen.","Submit form seventeen to request permission for form eighteen.",None),
("preview-demon","demon","Kal karenge. Maybe.","Kull kurengay. Maybe.",None),
("preview-overthinking","overthinking","What if they noticed? What if they remembered?","What if they noticed? What if they remembered?",None)]
phonetics={
"desk-bro":"Bhai too chull, kutch nuh-hee ho-gah.","desk-reply":"Uh-bay, tayray kutch nuh-hee ho-gah kay chucker main mayray el lug-tay hain!",
"desk-narrator":"Aur iss-ee koe kuhtay hain dost-ee.","save-bro":"Bhai, progress ho ruh-hee hai! Ghur pay but-ah-oon?",
"save-ghost":"Chull, zindagee main pehlee baar kutch achieve kee-ya.","save-principal":"Yeh checkpoint hai, promotion letter nuh-hee.",
"achievement-casualty":"Tutorial main hee niput guh-ya? Legendary.","achievement-comeback":"Ayein? Too pass kay-say hoe guh-ya?",
"ghost-whisper":"Roll number but-ah, bhai.","samosa-laugh":"Heh heh! Puckud kay dikha!",
"boss-enter":"Silence! Aaj main khud bell buh-jaunga.","idle-roast":"Bhai, A F K hai ya zindagee say resign kur dee-ya?",
"locker-principal":"I D card kuh-haan hai?!","locker-player":"Uh-bay, sir?!",
"ending-75":"Bhai, finally seventy-five percent ho guh-ee. Tayray pee-chay bhaag-tay bhaag-tay may-ree khud kee attendance short ho guh-ee.",
"ending-reply":"Toe ub pee-cha choh-day-ga?","ending-bye":"Haan bhai. Ub placement waalay bhoot say mil. Best of luck, bay-roz-gaar.",
"ending-round":"Uh-bay, bee ess dee kay! Round two!","ending-round-clean":"Uh-bay! Round two!",
"ending-panic":"Uh-bay tay-ree maa kee!","ending-panic-clean":"Uh-bay yaaar!","ending-cancelled":"Academic comeback cancelled."}
for key,role,caption,speech,chapter in extra:
    lines[key]=dict(role=role,subtitle=caption,speech=speech,local=phonetics.get(key,speech),chapter=chapter,language="hinglish" if key in phonetics else "en",humor="clean" if key.endswith("-clean") else "standard")
(root/"src/audio").mkdir(exist_ok=True)
(root/"src/audio/catalog.json").write_text(json.dumps(dict(voices=roles,lines=lines),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

