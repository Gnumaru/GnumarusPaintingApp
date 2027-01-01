Configurações
=============

**Editar > Configurações** reúne todos os padrões num diálogo (a
maioria das mudanças atualiza a barra de status, a maioria das linhas
tem sua própria seta de redefinição). Todo rótulo e campo de
configuração mostra um tooltip explicativo ao passar o mouse (as mesmas
linhas são compartilhadas pela janela flutuante **Fundo** e pela folha
de configurações móvel):

* Fundo do canvas (quadriculado com quadrados 16x16 no espaço da
  imagem por padrão, cores ``#c7c7c7``/``#949494``, largura/altura
  configuráveis de 1..128, e modo espaço da imagem vs espaço da tela; o
  espaço da imagem move e dá zoom com o canvas enquanto o espaço da tela
  fica fixo), cor sólida (padrão ``#808080``) ou uma textura de papel
  integrada (**Papel A** ou **Papel B**, duas texturas 128x128 que
  acompanham a aplicação e são repetidas horizontal e verticalmente por
  toda a área do projeto), mais a cor fora do canvas (padrão
  ``#333333``). As texturas de papel integradas fazem parte da aplicação
  e nunca são salvas na pasta do projeto; o projeto guarda apenas qual
  textura de papel foi escolhida. A janela flutuante **Fundo** expõe as
  linhas de fundo e de grade de pixels.
* Grade de pixels (aparece a partir de 200% de zoom de qualquer
  jeito; zoom mínimo padrão ``1000%``, opacidade padrão ``100%``),
  passo de rotação (padrão ``15°``), zoom mínimo (padrão ``1%``).
  As configurações de fundo, quadriculado e grade de pixels também são
  gravadas em cada projeto salvo (seções ``background``, ``checker`` e
  ``grid`` de ``project.json``): abrir um projeto restaura esses valores
  em qualquer máquina em vez de usar as configurações locais dela.
  Projetos legados sem essas seções mantêm as configurações atuais.
* Formato de textura do projeto (WebP/JXL/AVIF/JPEG/PNG; modo sem
  perdas/com perdas para WebP/JXL/AVIF com WebP sem perdas por padrão,
  JPEG sempre com perdas, PNG sempre sem perdas) com uma única qualidade
  com perdas (padrão 95; o seletor some no modo sem perdas), nível de
  compressão PNG (inteiro 0..9, padrão 9), esforço de codificação JXL
  (inteiro 1..10, padrão 7, exibido quando o formato JXL do projeto está
  selecionado), velocidade de codificação AVIF (inteiro 0..10, padrão 6,
  exibido quando o formato AVIF do projeto está selecionado; 0 é o mais
  lento e 10 o mais rápido), método de compressão WebP (inteiro 0..6,
  padrão 4), nível de esforço WebP (inteiro 0..9, padrão 6; preset sem
  perdas), WebP quase sem perdas (inteiro 0..100, padrão 100 =
  desligado) — esses três aparecem quando o formato WebP do projeto está
  selecionado —, qualidade JXL das pontas (padrão 95),
  tamanho máximo do pincel (padrão 512, até 2048), arquivo de dados
  (``.gpa`` zipado padrão, JSON puro como opção), armazenamento de
  rich text (Embutido inline padrão, arquivos HTML em ``texts/``, ou
  HTML compactado ``texts/*.zip``), de vetor (SVG compactado
  ``svgs/*.zip`` padrão, arquivos SVG ``svgs/``, ou embutido),
  iluminação de modelo 3D (chapada padrão, ou da cena).
* Onion skin (desligado por padrão; 1 fantasma atrás / 1 na frente,
  matiz azul-atrás/vermelho-frente ligada, escala de resolução do cache
  0.1..1 padrão 1, quadros em cache 0..1000 padrão 10; contagens
  passado/futuro na faixa 0..8).
* Limpeza de importação (nenhuma/ajustar/cortar/cortar+ajustar,
  padrão cortar+ajustar) para importações de projetos inteiros; limiar
  alfa padrão do Ajustar textura (padrão 0); passo de expansão de
  célula (padrão ``16`` px); células vazias (segura o último quadro
  por padrão, ou não mostra nada).
* Duração padrão de quadro (padrão ``0,25`` s; faixa 0,001..60),
  quadros por segundo padrão (padrão ``4``; faixa 1..24; visão ligada
  por 1/x do mesmo valor, nunca salva), tempo do aviso flutuante
  (padrão ``2,0`` s).
* Salvar histórico de desfazer com o projeto (desligado por padrão;
  limitado por passos máximos, padrão 200, e megabytes de textura,
  padrão 10) para as pilhas de desfazer/refazer recarregarem ao
  abrir.
* Permitir alterações durante a reprodução (padrão desligado),
  pacotes largos de spritesheet (padrão ligado).
* "Sair do preto no seletor de cores" (padrão ligado, aplica-se ao
  trocar de modelo de cor) e "Sair do preto ao abrir o seletor de cores"
  (padrão desligado: quando ligado, abrir o seletor no preto puro muda a
  cor para uma cor viva; quando desligado, a cor não é alterada).
* Idioma
  (sistema/inglês/português/espanhol/francês/alemão/italiano/ucraniano/russo/chinês simplificado/japonês/coreano/árabe/hindi)
  — a interface é traduzida para inglês, português do Brasil, espanhol
  latino-americano, francês, alemão, italiano, ucraniano, russo, chinês
  simplificado, japonês, coreano, árabe ou hindi; o link do manual na Ajuda abre
  o manual em português do Brasil para pt-BR e o manual em inglês nos
  demais casos. O mesmo dropdown de idioma é o primeiro item da barra
  global de opções do editor. O layout do aplicativo permanece
  estritamente left-to-right em todos os idiomas: labels e textos em
  árabe usam direção de texto RTL apenas, sem espelhar a interface.
* Zoom da UI (50..500, padrão ``100``): escala a interface inteira via CSS
  ``zoom`` (o valor dividido por 100, então ``120`` define ``zoom: 1.2``).
  O layout continua preenchendo toda a viewport em qualquer nível de zoom
  como o zoom do navegador (a barra de status fica na borda inferior e o
  painel de camadas na borda direita), e o canvas com suas prévias de
  pincel e sobreposições continua alinhado ao ponteiro e preenchendo a
  área central. A rolagem automática da matriz e da lista de camadas
  mantém a célula e a linha ativas visíveis, longe dos cabeçalhos fixos
  e das barras de rolagem, em qualquer nível de zoom. Fica persistido no
  navegador e espelhado na barra global de opções do editor, ao lado do
  botão de opções da ferramenta e do dropdown de idioma.

A seta de redefinição de cada linha de armazenamento redefine **apenas
o valor daquela linha** para o padrão (formato da textura, qualidade com
perdas, compressão PNG, esforço JXL, velocidade AVIF, cada ajuste WebP
ou qualidade JXL da ponta, independentemente); as outras linhas de
armazenamento mantêm seus valores.

**Redefinir padrões** restaura o quadriculado, o fundo do canvas, a
grade de pixels, o passo de rotação, o zoom mínimo, o tempo do aviso, o
onion skin, o idioma, o zoom da interface, formato/qualidade sem perdas/qualidade com
perdas/esforço JXL/velocidade AVIF/método, esforço e quase sem perdas
WebP/qualidade JXL da ponta do pincel, limpeza de importação e
histórico; as linhas de limiar de ajuste, célula vazia, trava de
reprodução, pacotes, preto, passo de expansão, tamanho máximo do pincel,
duração/FPS, compressão PNG e arquivo de projeto/texto/vetor/iluminação
mantêm seus valores.
