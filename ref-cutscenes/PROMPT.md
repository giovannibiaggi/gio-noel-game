# Cutscenes do Gio Noel

Adicione 3 cutscenes animadas ao jogo: abertura, final e cena secreta. A animação é o coração desta tarefa: capriche, use quantos tokens precisar e não entregue algo genérico.

## Antes de começar

- Trabalhe na branch `cutscenes`, onde este arquivo está. Não faça push na `main`: ela publica o site sozinha.
- Leia inteiros `game.js`, `scenes.js`, `audio.js`, `style.css`, `index.html` e `sw.js`, e veja os 4 sprites em `assets/` (48x48, só busto).
- Abra `ref-cutscenes/amostra.html` por um servidor local na raiz do repositório e assista. É o estilo **aprovado**: função `styleA` em `amostra.js`, com `actor` (corpo inteiro), `face`, `sala`, `salaLive`, `sack`, `mug` e `box`. Parta desse visual e melhore. `styleB` e `styleC` foram descartados, ignore.
- A amostra é um rascunho rápido. Reescreva com código limpo e legível, sem copiar a escrita compactada.
- HTML/CSS/JS puro: sem bibliotecas, build, vídeo ou GIF. Tudo no canvas de 216x384, funcionando sem internet.

## Trabalhe em 2 etapas

1. Crie o motor das cenas, os personagens com todas as poses e expressões e um quadro parado de cada plano do roteiro. Mostre tudo numa única imagem e **PARE** para o Giovanni aprovar.
2. Só depois do ok, anime tudo, ligue ao jogo e teste.

## Estilo: teatrinho 8 bits

- Corpo inteiro, cabeça grande e corpo pequeno. A cabeça vem dos sprites atuais, para os rostos continuarem reconhecíveis. Não altere os sprites que o jogo usa.
- Plano aberto em 1x e closes em 2x, com cortes secos ou deslocamento suave da câmera. Sempre pixels inteiros, sem suavização e sem misturar tamanhos de pixel no mesmo plano.
- Paleta natalina quente contra a noite azul. O Doutor traz tons frios e bordô.
- Faixas pretas em cima e embaixo, que entram deslizando. Elas nunca cobrem os pés dos personagens nem o texto.

## Qualidade da animação

- Antecipação antes de cada ação, exagero no meio e acomodação no fim.
- Esticar e amassar de 1 a 3 px nos pulos e pousos. Movimento com aceleração, nunca linear.
- Ninguém congelado: respiração, piscadas irregulares, pompom do gorro e vapor do café com atraso em relação ao corpo.
- Expressões de cada um: neutro, feliz, surpreso, bravo, triste, envergonhado e enjoado, além da boca mexendo enquanto o texto aparece.
- Caminhada com pelo menos 4 quadros. Poses próprias: carregar e arrastar o saco, tomar café, pintar, tocar piano, sentar no chão, sentar à mesa e pose heroica.
- Fundo vivo: neve na janela, luzinhas da árvore, fogo na lareira, poeira nos pousos.
- A piada está no tempo: deixe de 0,5 a 1 s de silêncio antes de cada virada cômica.

## Roteiro

As falas abaixo são finais. Não reescreva nenhuma.

### Cena 1: abertura (cerca de 18 s)

1. Sala de Natal à noite, aconchegante. O Zé pinta uma bola da árvore, a irmã toca piano e o Gio fecha o saco de presentes, orgulhoso.
2. A luz falha e apaga. A porta range e abre. Aparece só a sombra do Doutor, com o vapor da caneca.
3. Ele entra e dá um gole demorado. Todos esperam, parados, olhando.
4. DOUTOR: "Natal? Só depois do meu café."
5. A luz volta. Ele tenta levar o saco, que é pesado demais: puxa, escorrega, disfarça e sai arrastando, tentando manter a pose.
6. O Gio dá um passo à frente e aponta para a porta. A fala sai em três tempos, cada um na sua caixa:
   - GIO, indignado: "Esse saco não é seu!"
   - Tudo para. O Gio vira devagar para a câmera, com o meio sorriso irônico. GIO, em letra menor, como um aparte: "(Lá ele)". Segure 1 s. O Zé e a irmã se olham.
   - Ele ajeita o gorro, decidido. GIO: "Vamo nessa!"
7. O Gio corre para fora, volta para pegar um pudim e sai de novo. Transição para a fase 1.

### Cena 2: final (cerca de 28 s, mais créditos)

8. Consultório depois da explosão, com fumaça. O Doutor está sentado no chão, descabelado. Vira a caneca vazia e cai uma única gota.
9. Close, olhos baixos, luz fraca e música emotiva. DOUTOR: "Eu só queria ser um bom guri."
10. Pausa. Um facho de luz dourada entra e o Gio aparece em pose de herói salvador, visto um pouco de baixo, com gorro e casaco balançando ao vento e brilhos em volta. A música cresce. Ele estende a mão. GIO: "Nunca é tarde para resgatar seu presente."
11. O Doutor segura a mão dele, levanta e devolve o saco, envergonhado.
12. O presente dele: o Zé pinta a caneca de Natal com um floreio exagerado e respinga tinta no nariz do Doutor, que tenta ficar sério e acaba sorrindo.
13. Transição para a sala, com a ceia posta. Todos à mesa, a irmã ao piano e o Doutor de gorro torto. O arroz com uva passa chega até o Gio, que olha para a câmera, enjoado, e empurra o prato devagar para o lado.
14. A câmera se afasta: a casa vista de fora, iluminada, com neve caindo. Letreiro: "FELIZ NATAL!" Os créditos sobem por cima.

### Créditos

A piada é que os mesmos dois nomes se repetem em tudo. Os cargos sobem num ritmo cada vez mais rápido, e a cada nome os personagens reagem mais incrédulos nos cantos da tela. Lista num array `CREDITOS`, fácil de editar:

- História e roteiro: Giovanni e Claudinho de Sá
- Código: Giovanni e Claudinho de Sá
- Direção: Giovanni e Claudinho de Sá
- Edição e montagem: Giovanni e Claudinho de Sá
- Desenhos e animação: Giovanni e Claudinho de Sá
- Música e efeitos: Giovanni e Claudinho de Sá
- Voz do Gio Noel: Giovanni
- Pudim: Giovanni e Claudinho de Sá
- Quem fez o resto: Giovanni e Claudinho de Sá

Depois, o elenco, cada personagem com uma gracinha ao lado do nome: Gio Noel, Zé (duende pintor), a duende pianista e Doutor Varicocele. Fecha com "FELIZ NATAL!".

### Cena 3: secreta (cerca de 10 s)

Passa depois dos créditos, só na primeira vez que o modo infinito é liberado.

15. Sala vazia, de madrugada. Só a caneca pintada na mesa. Silêncio por 1,5 s. A caneca treme uma vez, para, e treme mais forte.
16. Dois olhos se abrem dentro do café. Texto: "ISSO NÃO ACABOU."
17. O Doutor passa sonolento, de gorro torto, pega a caneca sem olhar e dá um gole. Os olhos dele acendem. É por isso que ele volta como vilão no infinito: o café enfeitiçou ele.
18. Tela preta seca. Depois: "MODO INFINITO LIBERADO!"

## Texto e som

- Sem voz nas cenas. As falas aparecem letra por letra na caixa da amostra, com o nome de quem fala, no máximo 2 linhas e tempo confortável para uma criança de 10 anos ler.
- Ao vencer a fase 3 o jogo já toca a voz "Bom guri". Deixe ela terminar antes da cena final: ela prepara a fala 9.
- Trilha 8 bits original em Web Audio: aconchegante e depois tensa na abertura, emotiva, heroica e festiva no final, quase silêncio na secreta.
- Efeitos sincronizados: porta, gole, saco arrastando, passos, pincel, gota, caneca tremendo.
- Respeite o botão de mudo e nunca deixe duas músicas tocando juntas.

## Como se encaixa no jogo

- Abertura: passa sozinha só na primeira vez que alguém toca em JOGAR no modo normal (localStorage com try/catch). Depois vira um botão discreto "VER HISTÓRIA" na capa, que ao terminar volta para a capa.
- Final: passa ao vencer a fase 3, antes da tela de vitória atual. A secreta vem logo depois, se for a primeira vez.
- IMPORTANTE: salve o recorde e a liberação do infinito ANTES da cena final. Quem fechar o jogo no meio não pode perder nada. Não grave nem anuncie o recorde duas vezes.
- Tentar a fase de novo e jogar o infinito nunca mostram cenas.
- Botão "PULAR" visível desde o início, com área de toque de pelo menos 44x44 px. Um toque no resto da tela completa o texto, outro avança.
- Com o app em segundo plano, a cena pausa e volta de onde parou.

## Arquitetura

- Arquivo novo `cutscenes.js`: um motor pequeno e as cenas descritas como dados (ator, ação, tempo, curva, fala). Falas juntas no topo do arquivo, fáceis de editar.
- Cada cena é função do tempo: dado um t, o quadro é sempre o mesmo.
- Atalho de teste: `?cena=abertura&t=4.5` abre a cena parada nesse ponto.
- Carregue no `index.html`, inclua os arquivos novos em FILES no `sw.js` e suba a versão do CACHE.
- Fluido em celular simples: pré-renderize fundos e poses, sem criar objetos a cada quadro. A amostra gera o contorno a cada quadro: guarde em cache.

## Cuidados

- Crianças jogam. A cena secreta é engraçada, não terror. Nada piscando mais de 3 vezes por segundo.
- Não mude a dificuldade, os controles, as fases nem o modo infinito.
- Comentários curtos, sem linhas separadoras cheias de traços.

## Teste antes de entregar

- Com Playwright, tire quadros de cada cena a cada 0,5 s em 390x780 e 1280x720, monte uma folha por cena e OLHE as imagens: texto cortado, personagem fora do lugar, pulos entre quadros, rosto irreconhecível. Corrija e repita até ficar bom.
- Teste: primeira e segunda vez, pular no começo e no meio, rever pela capa, vencer pela primeira e pela segunda vez, mudo ligado, app em segundo plano e fechar durante a cena final.
- Confirme que não há erros no console e que o jogo funciona sem internet.

Ao terminar, apague a pasta `ref-cutscenes`, faça commit e push na branch `cutscenes`, mostre as folhas e diga o que não conseguiu testar. Não faça merge: o Giovanni aprova antes.
