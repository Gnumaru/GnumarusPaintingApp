Camadas
=======

Painel
------

Cada linha seleciona a camada e expõe: visibilidade (caixa do painel,
olho da matriz, a ação ``Alternar visibilidade da camada atual`` ou
``Ctrl+Shift+L`` para alternar a camada ativa), opacidade, modo
de mesclagem (normal, multiplicar, tela, escurecer, clarear, somar,
diferença, exclusão, subtrair, dividir, desviar cores, queimar cores,
queimar linear, sobrepor, luz suave, luz intensa, luz vívida, luz linear,
luz do pino, mistura dura, cor mais escura, cor mais clara, matiz,
saturação, cor, luminosidade, dissolver),
travas de canal vermelho/verde/azul/alfa, renomear, redimensionar e
mover/excluir por linha. Todo modo compõe igual no canvas, na prévia
final, na exportação achatada e nos dados do JSON auxiliar. Selecione
várias com ``Ctrl``/``Shift`` para excluir em massa; arraste nomes
para aninhar sob máscaras (``Alt+Left``/``Alt+Right`` aninha
fora/dentro, ``Shift+ArrowUp``/``Shift+ArrowDown`` movem a camada,
``PageUp``/``PageDown`` selecionam acima/abaixo, ``Insert`` adiciona
uma camada); pais recolhidos escondem os filhos. Cada linha de camada
tem um contorno interno permanente em azul acinzentado de baixa
saturação, para que filhos aninhados (recuados 8 px por nível) fiquem
visualmente distintos das linhas vizinhas; a linha ativa/selecionada
mantém seu contorno amarelo mais forte. Movimentos não destrutivos de
célula ficam nas ferramentas de transformação — veja
:doc:`transforms`.

Travas de canal
---------------

Qualquer combinação trava por camada e persiste no projeto. Pintura,
limpeza e Fundir abaixo escrevem só canais destravados (travar o alfa
mantém a opacidade; travar o verde torna a tinta ciano em azul).
Travas são estruturais: não entram no desfazer, mas fundir restaura as
travas da camada removida ao desfazer.

Redimensionar, ajustar e transformar
------------------------------------

Redimensionar por camada (1…1024 por lado no diálogo, maior via
expansão do canvas) preserva o canto superior esquerdo, preenche o
novo com transparência e corta o excesso — uma entrada de desfazer.
**Redimensionar para o canvas** iguala ao canvas; **Ajustar textura
ao tamanho** apara bordas transparentes (limiar + configuração).
O menu da camada também redefine a transformação.

Máscaras e fusão
----------------

A camada vira máscara de aninhamento (e volta) pelo menu de contexto;
regiões mascaradas compõem através da mãe. **Fundir abaixo** (``Ctrl+E``)
compõe sobre a camada inferior, ciente de quadros, preservando a
transformação de baixo quando possível.

Células
-------

Cada posição camada × quadro é uma célula: células vazias materializam
conteúdo (e textura, se faltar) na primeira pintura. O modo de célula
vazia decide o que ela mostra — **segurar** (padrão) repete o último
quadro não vazio, **nada** mostra transparência. Recortar volta a
transparente; menus desvinculam/religam conteúdos compartilhados.
