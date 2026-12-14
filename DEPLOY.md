# Publicar o jogo no Netlify (grátis, com repositório privado)

O jogo é um site estático (HTML, CSS e JS), sem etapa de build. O arquivo
`netlify.toml` já diz ao Netlify o que publicar.

## 1. Escolher o branch

O Netlify publica um branch do GitHub. Duas opções:

- **Recomendado:** juntar este branch na `main` (por um pull request) e
  publicar a `main`.
- **Ou:** publicar direto o branch `claude/dazzling-lamport-wgkaku`.

## 2. Criar a conta e ligar ao GitHub

1. Abra <https://app.netlify.com> e clique em **Sign up**.
2. Escolha **Continue with GitHub** e autorize.
3. No painel, clique em **Add new project** (em versões antigas do painel:
   **Add new site**) e depois em **Import an existing project**.
4. Escolha **GitHub**. Na tela do GitHub que abrir, marque
   **Only select repositories**, selecione `gio-noel-game` e confirme.
   O Netlify passa a enxergar o repositório privado; ninguém mais vê o código.

## 3. Configurar e publicar

1. Selecione o repositório `gio-noel-game`.
2. Em **Branch to deploy**, escolha o branch do passo 1.
3. Deixe **Build command** vazio e **Publish directory** como `.`
   (o `netlify.toml` já preenche isso).
4. Clique em **Deploy**. Em cerca de 1 minuto aparece um link como
   `https://nome-aleatorio.netlify.app`.

## 4. Dar um nome bonito ao link

1. Vá em **Project configuration** (ou **Site configuration**) → **General** →
   **Change project name**.
2. Digite, por exemplo, `gio-noel`. Se estiver livre, o link vira
   `https://gio-noel.netlify.app`.

## 5. Atualizações

Cada push no branch escolhido publica de novo, sozinho. Quem já abriu o jogo
recebe a versão nova na **segunda** vez que abrir (o jogo fica guardado no
aparelho para funcionar sem internet).

Se adicionar ou remover arquivos do jogo, atualize a lista `FILES` e troque a
versão `CACHE` em `sw.js`.

## 6. Instalar na tela inicial (PWA)

- **iPhone (Safari):** abra o link → botão **Compartilhar** →
  **Adicionar à Tela de Início**.
- **Android (Chrome):** abra o link → menu **⋮** → **Instalar app**
  (ou **Adicionar à tela inicial**).

O ícone é o Gio Noel e o jogo abre em tela cheia, sem a barra do navegador.

## Testar no computador

```bash
python3 -m http.server 8000
```

Abra <http://localhost:8000>. Para testar no celular na mesma rede Wi-Fi, use
`http://IP-DO-COMPUTADOR:8000` (sem HTTPS a instalação na tela inicial não
aparece; ela funciona no link do Netlify).

## Duração do jogo

No começo de `game.js`: `const DURACAO_JOGO_MIN = 2.5;`
(use `1` para testes rápidos).
