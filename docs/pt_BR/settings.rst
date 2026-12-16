Configurações
=============

**Editar > Configurações** reúne todos os padrões num diálogo (cada
mudança vai para a barra de status, a maioria das linhas tem sua
própria seta de redefinição):

* Fundo do canvas (quadriculado com quadrados 16x16 no espaço da
  imagem, ``#c7c7c7``/``#949494``) ou cor sólida (padrão ``#808080``),
  mais a cor fora do canvas (padrão ``#333333``).
* Grade de pixels (aparece a partir de 200% de zoom de qualquer
  jeito; zoom mínimo padrão ``1000%``, opacidade padrão ``100%``),
  passo de rotação (padrão ``15°``), zoom mínimo (padrão ``1%``).
* Formato de textura do projeto (WebP/JXL/AVIF/JPEG; WebP sem perdas
  por padrão, JPEG sempre com perdas) com uma única qualidade com
  perdas (padrão 95; o seletor some no modo sem perdas), nível de
  compressão PNG (padrão 9), esforço de codificação JXL (inteiro 1..10,
  padrão 1, exibido quando o formato JXL do projeto está selecionado),
  velocidade de codificação AVIF (inteiro 0..10, padrão 10, exibido
  quando o formato AVIF do projeto está selecionado; 0 é o mais lento e
  10 o mais rápido), método de compressão WebP (inteiro 0..6, padrão 4),
  nível de esforço WebP (inteiro 0..9, padrão 6; preset sem perdas),
  WebP quase sem perdas (inteiro 0..100, padrão 100 = desligado) — esses
  três aparecem quando o formato WebP do projeto está selecionado —,
  qualidade JXL das pontas (padrão 95),
  tamanho máximo do pincel (padrão 512, até 2048), arquivo de dados
  (``.gpa`` zipado padrão, JSON puro como opção), armazenamento de
  rich text (Embutido inline padrão, arquivos HTML em ``texts/``, ou
  HTML compactado ``texts/*.zip``), de vetor (SVG compactado
  ``svgs/*.zip`` padrão, arquivos SVG ``svgs/``, ou embutido),
  iluminação de modelo 3D (chapada padrão, ou da cena).
* Onion skin (desligado por padrão; 1 fantasma atrás / 1 na frente,
  matiz azul-atrás/vermelho-frente ligada, cache de 10 quadros em
  resolução cheia).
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
* Sair do preto no seletor de cores (padrão ligado).
* Idioma (sistema/inglês/português) — o link do manual na Ajuda segue
  esta configuração.

**Redefinir padrões** restaura canvas, grade, fundo, rotação, zoom,
aviso, onion skin, idioma, formato/modo/qualidade de textura/esforço
de codificação JXL/velocidade de codificação AVIF/método, esforço e
quase sem perdas WebP/qualidade do pincel, limpeza de importação e
histórico; as
linhas de limiar de ajuste, célula vazia, trava de reprodução,
pacotes, preto, passo de expansão, tamanho máximo do pincel,
duração/FPS e projeto/texto/vetor/iluminação/PNG mantêm seus valores.
