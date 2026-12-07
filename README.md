# Vlog IT – Front-end

Aplicație web de tip platformă de vloguri pentru comunitatea IT: utilizatorii își fac cont, își încarcă videoclipuri, le editează/șterg, iar ceilalți le pot căuta, filtra după taguri, viziona și aprecia (like). Acest repository conține **partea de front-end**; comunică printr-un API REST cu un back-end separat.

---

## Cuprins

1. [Funcționalități](#funcționalități)
2. [Tehnologii folosite](#tehnologii-folosite)
3. [Cum rulezi proiectul](#cum-rulezi-proiectul)
4. [Structura proiectului](#structura-proiectului)
5. [Detalii de implementare](#detalii-de-implementare)
6. [Ce am învățat](#ce-am-învățat)
7. [La ce ne-am blocat](#la-ce-ne-am-blocat)
8. [Experiența noastră](#experiența-noastră)
9. [Limitări cunoscute și pași următori](#limitări-cunoscute-și-pași-următori)

---

## Funcționalități

- **Autentificare**: înregistrare (nume, telefon, e-mail, parolă + confirmare) și login; sesiunea se păstrează la reîncărcarea paginii.
- **Feed public** (`/vlogs`): grilă de vloguri, căutare text (titlu, descriere, taguri), filtrare după taguri (separate prin virgulă) și secțiunea „Most liked" (top 5).
- **Pagina unui vlog** (`/vlog/:id`): player video, titlu, descriere, taguri, număr de vizualizări, „acum X ore", like / unlike.
- **Profil** (`/profile`): lista propriilor vloguri, creare vlog nou (upload video cu previzualizare), editare titlu/descriere/taguri, ștergere.
- **Responsive**: layout pentru mobil, tabletă și desktop, meniu burger pe ecrane mici, carusel cu scroll-snap pe mobil, fundal diferit în funcție de ecran și de starea de autentificare.

## Tehnologii folosite

| Zonă          | Tehnologie                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------- |
| UI            | **React 19** (componente funcționale + hooks)                                                       |
| Limbaj        | **TypeScript**                                                                                      |
| Routing       | **React Router v7** (`BrowserRouter`, rute imbricate cu `<Outlet />`, `NavLink`, `useSearchParams`) |
| Stare globală | **Context API** (`AuthContext`)                                                                     |
| Rețea         | `fetch` nativ, învelit într-un wrapper propriu (`utils/api.ts`)                                     |

Nu am folosit librării de UI (MUI, Tailwind etc.) sau de fetching (axios, React Query) – am vrut să înțelegem mecanismele de bază.

## Cum rulezi proiectul

```bash
npm install
npm run dev        # server de dezvoltare
npm run build      # verificare TypeScript + build de producție
```

Creează un fișier `.env` în rădăcină:

```env
VITE_API_URL="http://localhost:6969"
```

Dacă variabila lipsește, aplicația folosește implicit `/api`

Back-end-ul trebuie să expună: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `GET /vlogs`, `GET /vlogs/me`, `GET /vlogs/:id`, `POST /vlogs` (multipart, câmpul `video`), `PATCH /vlogs/:id`, `DELETE /vlogs/:id`, `POST /vlogs/:id/view`, `POST` / `DELETE /vlogs/:id/like`.

## Structur

```
src/
├── main.tsx
├── App.tsx                   # providers + definirea rutelor
├── context/AuthContext.tsx   # user, login, register, logout, restaurare sesiune
├── utils/
│   ├── api.ts                # wrapper peste fetch (token, JSON/FormData, erori)
│   └── Input/                # input reutilizabil cu iconiță
├── layouts/Layouts.tsx       # Navbar + <Outlet/> + Footer
├── components/
│   ├── AppBackground/        # fundal în funcție de breakpoint + stare auth
│   ├── Navbar/               # navigare, meniu burger, buton Search
│   └── Footer/
└── pages/
    ├── Home/   Login/   sign_up/
    ├── Feed/                 # căutare, filtrare, carusel
    ├── Vlogs/VlogPage.tsx    # player + like + vizualizări
    └── Profile/              # profil + PopUps/ (creare, editare/ștergere)
```

## Detalii de implementare

### Autentificare (`AuthContext`)

- Token-ul JWT se salvează în `localStorage` (`auth_token`).
- La prima încărcare, un `useEffect` apelează `GET /auth/me`. Cât timp răspunsul nu a venit, `loading = true`, iar Navbar-ul și fundalul nu „clipesc" între starea de vizitator și cea de utilizator logat. Dacă token-ul nu mai e valid, este șters.
- Efectul folosește un flag `cancelled` ca să nu setăm stare pe o componentă demontată.
- `login`, `register`, `logout` sunt învelite în `useCallback`, iar valoarea contextului în `useMemo`, pentru a evita re-randări inutile ale consumatorilor.
- Hook-ul `useAuth()` aruncă o eroare clară dacă este folosit în afara `AuthProvider`.

### Clientul HTTP (`utils/api.ts`)

Un singur `request<T>()` generic, folosit peste tot:

- atașează automat `Authorization: Bearer <token>`;
- setează `Content-Type: application/json` **doar** când body-ul nu este `FormData` (la upload, browserul trebuie să seteze singur `boundary`-ul multipart);
- citește răspunsul ca text și abia apoi încearcă `JSON.parse`, ca să suporte răspunsuri `204` / goale (ex. `DELETE`);
- transformă erorile de rețea și răspunsurile non-2xx în `Error` cu un mesaj lizibil (`body.message` de la server), pe care paginile îl afișează direct utilizatorului.

### Rutare și layout

Toate paginile sunt copii ai unui `<Layout />` (Navbar + `<main><Outlet/></main>` + Footer). Navbar-ul își schimbă link-urile după starea de autentificare și se închide automat la schimbarea rutei (`location.key`). Butonul „Search" navighează la `/vlogs` cu `state: { focusSearch: true }`, iar Feed-ul pune focus în câmpul de căutare și face scroll până la el.

### Feed: căutare și filtrare

- Textul căutat trăiește în **URL** (`?q=...`, `useSearchParams`), deci poate fi copiat/partajat și supraviețuiește la refresh.
- Filtrul de taguri acceptă mai mulți termeni separați prin virgulă; un vlog trece filtrul dacă **fiecare** termen se potrivește cu cel puțin un tag.
- Click pe un tag dintr-un card completează automat filtrul.
- Listele filtrate și „Most liked" sunt calculate cu `useMemo`.
- `FeedList` este o grilă pe desktop/tabletă și un **carusel cu `scroll-snap` + săgeți** pe mobil (`scrollBy` cu `behavior: "smooth"`), fără nicio librărie.
- Thumbnail-urile sunt chiar elementul `<video preload="metadata">` cu `#t=0.1` în URL, deci nu am avut nevoie de generare de imagini pe server.

### Pagina vlogului

- **Vizualizările** se incrementează o singură dată per deschidere, printr-un `useRef` care ține minte ultimul `id` numărat (altfel `StrictMode` rulează efectul de două ori în dezvoltare și dubla vizualizările).
- **Like/unlike** este decis de server (care ține minte utilizatorii); clientul trimite `POST` sau `DELETE` în funcție de `vlog.liked`, blochează butonul cât timp cererea e în curs (`liking`) și redirecționează la `/login` dacă utilizatorul nu e autentificat.
- **Închiderea** (butonul X sau `Escape`) merge înapoi în istoric dacă utilizatorul a venit din aplicație, sau la `/profile` dacă a intrat direct pe link (diferențiem prin `location.key === "default"`).
- `timeAgo()` formatează data în „5m ago", „3d ago" etc.

### Profil și pop-up-uri

- **Creare** (`CreatePopUp`): validări pe client (tip `video/*`, maxim 200 MB, titlu obligatoriu), previzualizare cu `URL.createObjectURL` (eliberat cu `revokeObjectURL` în cleanup), trimitere ca `FormData` (`title`, `description`, `tags` ca JSON, `video`).
- **Editare/ștergere** (`VlogPopUp`): `PATCH` pentru câmpurile text, `DELETE` cu confirmare; starea listei se actualizează local (fără refetch).
- Ambele pop-up-uri se închid cu `Escape` sau click pe overlay (`stopPropagation` pe conținut) și au `role="dialog"`.

### Fundal adaptiv (`AppBackground`)

Un hook `useMediaQuery` (bazat pe `window.matchMedia`) și un `useBreakpoint()` determină `mobile | tablet | desktop`. Împreună cu starea de autentificare se construiește o clasă CSS tipizată cu template literal types (`bg-${auth|guest}-${mobile|tablet|desktop}`), astfel încât TypeScript prinde clasele greșite. Imaginile de fundal diferă între vizitator și utilizator logat și între dispozitive.

### Accesibilitate

Butoane cu `aria-label`, `aria-pressed` la like, `aria-expanded` / `aria-controls` la meniul burger, `role="alert"` la erori, `role="search"` la căutare, elemente clicabile ne-`button` cu `role="button"`, `tabIndex` și suport pentru `Enter`.

## Ce am învățat

- **Context API pentru autentificare** și de ce merită stabilizate valorile cu `useCallback`/`useMemo`.
- **Upload de fișiere**: `FormData`, multipart, `URL.createObjectURL`, validare pe client (care **nu** înlocuiește validarea pe server)

## La ce mi-am batut capul

1. **Fundalul pe mai multe dispozitive și stări.** Combinația mobil/tabletă/desktop × vizitator/logat a dat inițial clase CSS greu de urmărit; tipizarea numelor claselor a ajutat mult.
2. **CORS și variabile de mediu.** Diferența dintre dev și producție, `VITE_` ca prefix obligatoriu, repornirea serverului după modificarea `.env`.
