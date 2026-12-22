# Gio Noel salva o Natal

Jogo de Natal em 8 bits para celular, em HTML, CSS e JavaScript puro.
O Doutor Varicocele quer acabar com o Natal e o Gio Noel precisa vencê-lo.

- Arraste o dedo para mover o Gio Noel, desvie do café e dos ataques de cada fase.
- Pegue comidas boas para encher a barra de força e soltar o raio. Três raios vencem.
- Instalável na tela inicial (PWA) e funciona sem internet depois de aberto.

Como publicar: veja [DEPLOY.md](DEPLOY.md).

## Modo infinito e recordes

- Ao vencer a fase 3 aparece "Você salvou o Natal!" e o modo infinito é liberado (guardado no aparelho). A capa passa a mostrar o botão **Modo infinito**.
- No infinito: sem fim. A dificuldade sobe sem parar com o tempo t da partida (ajustável em `CONFIG.INFINITO`, no topo de `game.js`): itens mais rápidos (até 2,5x), ataques mais frequentes e, a cada 30 s, um nível novo com um padrão novo (duplo, em onda, lateral). Zé e a irmã aparecem cada vez menos. Cada raio vale +200. Perdeu os corações, acabou.
- Cenários do infinito: trocam a cada 45 s (DMEC, praia, tabacaria, fliperama, espaço, Paula Ramos, CTC; só cenários próprios, sem a sala). Ficam em `scenes.js`: para criar outro, acrescente um item na lista `SCENES` com a função de desenho.
- Música do infinito: 3 músicas 8 bits originais (fliperama, funk, corrida), geradas em `audio.js`, cada uma toca 2 vezes e passa para a próxima.
- Nome e recorde ficam só no aparelho (localStorage). Cada nome (sem diferenciar maiúsculas) tem o seu recorde.

## Voz do Gio

- `assets/voz_bom_guri.mp3`: ao vencer cada fase do jogo normal.
- `assets/voz_presente.mp3`: quando o Zé transforma tudo em presente (normal e infinito).

## Ajuda automática (jogo normal)

- A dificuldade base não muda. Cada derrota sobe 1 nível de ajuda (máx. 4) e cada fase vencida desce 1; começar do zero a reinicia.
- Por nível: itens 7% mais lentos, copos 10% menos frequentes, comida 8% mais frequente, hitbox 1 px menor por lado. Ao tentar de novo, ganha até +2 corações.
- Ajustável em `AJUDA`, no topo de `game.js`. O infinito não tem ajuda.

## CONFIG (no topo de `game.js`)

- `DURACAO_JOGO_MIN`: duração das 3 fases (1 para testes, 2.5 na versão final).
- `VIDAS_INICIAIS`: corações no início (99 para testar as 3 fases sem perder; volte para 3).
