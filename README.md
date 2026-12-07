### I.Ce ai nevoie pentru a rula aplicatia:
- VSCode
- Node.js
- Git
- Baza de date MongoDB

(Optional)
- Resend (pentru cererea de resetare parola)

### II.Cum rulezi aplicatia:
1. In VSCode Deschizi un folder(locul in care vrei sa clonezi siteul) si deschizi terminalul si introduci:
```powershell
git clone https://github.com/tighiliumihai/it.git
```
2. Deschizi noul folder creat "it" in VSCode si in terminal introduci:
   
```powershell
cd backend
Copy-Item .env.example .env
```

  Deschide fisierul `backend/.env` si completeaza campul liber `MONGO_URI` cu adresa proprie de baza de date MongoDB cu urmatorul format:

```powershell
MONGO_URI="mongodb+srv://<utilizator>:<parola>@<cluster>.mongodb.net/itvlogs"
```

  De asemenea nu uita ca in Mongo Atlas sa adaugi si ip adressul tau pt ca altfel nu se conecteaza aplicatia la baza de date.

  (Optional)
  completeaza si campul `RESEND_API` cu propriul Resend API pentru a testa resetarea parolei prin email

3. In acelasi terminal din backend instaleaza dependentele si ruleaza:

 ```powershell
 npm install
 node server.js
 ```
  Backendul ruleaza pe portul `3000`.

4. In VSCode deschide un al doilea terminal din folderul `it` si rulezi urmatorele comenzi:

```powershell
cd frontend
npm install
npm run dev
```
     
5. Deschide in browser `http://localhost:5173`.

### III. Utilizarea Aplicatiei
1. Primul pas ar fi sa iti faci un cont:

   Apasa pe **Register** si creaza-ti un cont. 

   Dupa inregistrare vei fi automat logat in contul tau(pentru urmatoarele 7 zile sau pana la logout) si redirectionat pe pagina de profil.
  
   <img width="1917" height="910" alt="Screenshot 2026-12-07 191324" src="https://github.com/user-attachments/assets/f0655c61-7140-4d6d-96e1-7e57d640736e" />

2. Pentru a iti edita profilul(sa schimbi poza de profil/numele/numarul de telefon) apasa pe **Edit Profile**.
   
   <img width="1917" height="906" alt="Screenshot 2026-12-07 192013" src="https://github.com/user-attachments/assets/73de2e54-c05d-4a37-9ed1-b9bcaf66c854" />

3. Pentru a crea o postare apasa pe **Create Post** si dupa ce ai adaugat un video si ai completat spatiile libere pentru titlu, descriere si taguri apesi **Post Vlog**.
   

<table align="center">
  <tr>
    <th align="center">Create Post</th>
    <th></th>
    <th align="center">Post Vlog</th>
  </tr>
  <tr>
    <td align="center">
      <img src="https://github.com/user-attachments/assets/9fac7f3a-2083-40bc-a09b-67975c9ab7a6" width="420" alt="Butonul Create Post">
    </td>
    <td align="center" valign="middle"><strong>→</strong></td>
    <td align="center">
      <img src="https://github.com/user-attachments/assets/ad222690-a238-47d9-8fe4-4e1c0d96066d" width="420" alt="Formularul Post Vlog">
    </td>
  </tr>
</table>

4. Pentru a vedea vlogurile altora apasa pe **Search**
   Pe pagina de Search poti cauta dupa nume sau sa filtrezi in functie de taguri vlogurile care iti apar.
   Sunt Afisate si top 3 cele mai populare vloguri in functie de numarul de like-uri.

   Pentru a vedea un vlog apasa pe el pentru a intra pe pagina acestuia.

   <img width="1917" height="902" alt="Screenshot 2026-12-07 194408" src="https://github.com/user-attachments/assets/15770621-635a-404b-95af-33e735b43b60" />

5. Odata intrat pe pagina unui vlog, te poti uita la el sa dai like sau sa lasi un comentariu
   
   <img width="1917" height="903" alt="Screenshot 2026-12-07 194734" src="https://github.com/user-attachments/assets/dcd3fc55-32f1-4fec-95b6-a03d9ed2ec6e" />
   
   **Like / Unlike**
   
   ![Animația de like și unlike](frontend/src/assets/like-unlike.gif)

   **RESET PASSWORD**

   Pe pagina de login exista butonul de Forgot Password la care iti va cere mailul prin care vei primi un link de resetare al parolei:

   <table align="center">
  <tr>
    <th>Password Reset</th>
    <th>Email</th>
    <th>New Password</th>
  </tr>
  <tr>
    <td align="center">
      <img src="https://github.com/user-attachments/assets/9947eb3a-0bc5-427d-8cd9-46b56e70bfa5" width="380" alt="Formularul de resetare a parolei">
    </td>
    <td align="center">
      <img src="https://github.com/user-attachments/assets/37eeed8a-4c23-4758-a7a4-52f381349c5c" width="380" alt="E-mailul cu linkul de resetare">
    </td>
    <td align="center">
      <img src="https://github.com/user-attachments/assets/71fa49bc-0bd9-45aa-9375-daa001fc3cf5" width="380" alt="Formularul pentru parola nouă">
    </td>
  </tr>
</table>

### IV. Functionalitati

1. **Principale:**

   - **Homepage si navigare responsive**
   - **Footer pentru retele de sociale**
   - **Register cu cookies, Login si Logout**
   - **Profil**
   - **Publicare Vloguri**
   - **Pagina pentru fiecare vlog cu like/unlike**
   - **Search Page cu vloguri si Most Liked**

2. **Bonusuri:**

   - **Forgot Password**
   - **Editare si stergere vloguri**
  
### V. Implementare

1. Inregistrare, Autentificare si Profil
   - La Register dupa ce sunt introduse datele in campurile respective(nume, telefon, mail, parola), backendul verifica datele acestea si salveaza in MongoDB un hash al parolei calculat cu scrypt.
   - Utilizatorul este automat autentificat dupa inregistrare iar serverul trimite un cookie de sesiune ca sa il tina logat pt urmatorele 7 zile sau pana la logout.
   - Frontendul apeleaza `GET /me` sa vada daca sesiunea mai e valida in functie de asta afiseaza `Login` si `Register` sau `Profile` si `Logout`.
   - Prin `GET /me/vlogs` se cer vlogurile postate de utilizator pentru pagina de profil.
  
2. Publicare si stocare vloguri
   - La publicarea unui vlog se trimit datele catre `POST /me/vlogs`.
   - Thumbnailul unui vlog este salvat ca un JPEG fiind primul frame de la videoul vlogului.
   - Pentru fisierul video am folosit GridFS care imparte fisierele in parti deoarece MongoDB accepta maxim 16 MiB pe document. Am setat limita la un video la 75 MiB si acesta mai departe este impartit pana la 5      parti de 15 MiB. Partile din video au un id comun ``files_id`` ca sa se stie ca sunt din acelasi video.
   - Cand utilizatorul trece la o alta parte din video, serverul poate trimite doar portiunea de fisier ceruta de browser
   - Pentru operatiunile de `delete` sau `edit` ale unui vlog, backendul cauta vlogul dupa `ID` si verifica ownershipul.
  
3. Search Page si filtre
   - Pagina **Search** incarca vlogurile prin `GET /vlogs`.
   - Cautarea si filtrarea sunt trimise ca parametrii catre backend si serverul afiseaza vlogurile care se potrivesc.
   - filtrele sunt separate prin virgula ex: `sala, cros` si este pe baza de `OR` de arata vlogurile care se potrivesc cu cel putin un filtru.
  
4. Like-uri si clasament
   - In MongoDB este o lista cu ID-ul conturilor care au dat like la o postare.
   - Cand utilizatorul apasa pe testoasa, frontendul trimite la server starea dorita (like/unlike) iar backendul foloseste `$addToSet` pentru a adauga fara duplicate id-ul la like si `$pull` pentru a scoate id-       ul cand se da unlike.
   - Dupa confirmarea likeului se aplica animatia de like.
   - Pentru **Most Liked**, backendul calculeaza nr de voturi din fiecare lista si sorteaza descrescator vlogurile si returneaza top 3 vloguri.
  
5. Resetare parola
   - La completarea formularului de **Forgot Password**, backendul genereaza un token temporar si trimite un link pe email prin **Resend**,
   - Dupa introducerea unei noi parole, tokenul este invalidat iar utilizatorul e trimis pe pagina de `Login`.

6. CSS
   - In functie de dimensiune am creat variante diferite pentru Desktop, Medium si Mobile.









