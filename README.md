# Gio Noel salva o Natal

Jogo de Natal em 8 bits para celular, em HTML, CSS e JavaScript puro.
O Doutor Varicocele quer acabar com o Natal e o Gio Noel precisa vencê-lo.

- Arraste o dedo para mover o Gio Noel, desvie do café e dos ataques de cada fase.
- Pegue comidas boas para encher a barra de força e soltar o raio. Três raios vencem.
- Instalável na tela inicial (PWA) e funciona sem internet depois de aberto.

Como publicar: veja [DEPLOY.md](DEPLOY.md).

## Modo infinito e recordes

- Ao vencer a fase 3 aparece "Você salvou o Natal!" e o modo infinito é liberado (guardado no aparelho). A capa passa a mostrar o botão **Modo infinito**.
- No infinito: sem fim, trocando de cenário a cada 45 s (sala, DMEC, praia, tabacaria). Para criar outro: desenhe o fundo com `makeBg`, ponha o nome em `ENDLESS_SCENES` e a função em `SCENE_DRAW` (game.js). A cada 20 s tudo cai um pouco mais rápido e surgem mais ataques, até um teto (2 min). Cada raio vale +200. Perdeu os corações, acabou.
- Música do infinito: `assets/modo_infinito.mp3`, em loop sem emenda.
- Nome e recorde ficam só no aparelho (localStorage). Cada nome (sem diferenciar maiúsculas) tem o seu recorde.

## CONFIG (no topo de `game.js`)

- `DURACAO_JOGO_MIN`: duração das 3 fases (1 para testes, 2.5 na versão final).
- `VIDAS_INICIAIS`: corações no início (99 para testar as 3 fases sem perder; volte para 3).
