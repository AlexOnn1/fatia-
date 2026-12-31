# Fatia$

O rodízio se pagou? Conte as fatias, veja a hora em que a conta vira e dispute ao vivo com a mesa.

![Fatia$](public/compartilhar.jpg)

---

## Como funciona

**O prato é o placar.** A pizza tem 8 fatias. Quando a última sai, chega outra, e um contador guarda quantas pizzas já foram. No empate, o prato ganha o selo "Tá pago!" e a toalha vira de vermelha para verde, como o cartão de "sim" e "não" do rodízio. O que passar disso vira marca de lucro na borda.

**Só eu.** Informe o que pagou e conte. A comanda mostra o consumido a preço de cardápio, o custo por fatia e o saldo. O preço da fatia avulsa é editável, e a conta fica guardada por 12 horas no aparelho.

**Com a mesa.** Alguém abre a mesa e passa o código, o link ou o QR Code. Cada pessoa conta no próprio celular e o placar é ao vivo. No fim, o pódio revela 3º, 2º e 1º e gera duas imagens para o WhatsApp.

**Sair e voltar.** O lugar de cada pessoa fica guardado na mesa. No mesmo aparelho, o código oferece "Voltar como…". Em outro aparelho, a mesa lista os lugares vagos para a pessoa tocar no próprio nome. Lugares de quem está com a mesa aberta não aparecem.

---

## 🍕 Base de Comparação

**R$ 8,50 por fatia** — referência de mercado BR 2026.  
Cálculo: pizza média ~R$ 68 / 8 fatias (fonte: CNN Brasil / VR, 2024–2025).

---

## ⚙️ Configuração do Tempo Real (Firebase)

O app conta com suporte nativo ao **Firebase Realtime Database** para sincronizar celulares na mesa de forma 100% serverless e gratuita.

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/) e ative o **Realtime Database**.
2. Copie o arquivo `.env.example` para `.env`:
   ```bash
   cp .env.example .env
   ```
3. Preencha as chaves:
   ```env
   VITE_FIREBASE_API_KEY=sua-api-key
   VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
   VITE_FIREBASE_DATABASE_URL=https://seu-projeto-default-rtdb.firebaseio.com
   VITE_FIREBASE_PROJECT_ID=seu-projeto
   VITE_FIREBASE_STORAGE_BUCKET=seu-projeto.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=seu-sender-id
   VITE_FIREBASE_APP_ID=seu-app-id
   ```

4. Em **Realtime Database > Regras**, cole o conteúdo de [`database.rules.json`](database.rules.json) e publique.

As regras deixam cada mesa acessível só pelo código, impedem listar, apagar ou sobrescrever salas e recusam dados fora do formato. Como o app não tem login, quem tem o código ainda pode alterar a contagem de outra pessoa da mesma mesa. Para conferir as regras em um emulador (precisa de Java), sem tocar no banco real:

```bash
npx firebase-tools emulators:exec --only database --project demo-fatia "node tests/regras.mjs"
```

> 💡 **Modo Local / Sem Firebase**: Se você não configurar o `.env`, o aplicativo funciona automaticamente no modo local com sincronização multi-aba via `BroadcastChannel` e `localStorage`, ideal para testar no mesmo computador.

---

## 🛠️ Tech Stack

- **React 18** + **TypeScript**
- **Vite 5**
- **Firebase Realtime Database**
- **Canvas-Confetti**
- **CSS Modules**, com fontes próprias (Shrikhand e Gabarito, licença OFL)
- **Vitest** e **ESLint**
- **Zero frameworks pesados de UI**

---

## 🏃 Como Rodar

```bash
npm install
npm run dev
npm test
npm run lint
```

## 📦 Build para Produção

```bash
npm run build
npm run preview
```
