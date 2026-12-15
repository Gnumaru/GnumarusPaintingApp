Animação
========

A matriz
--------

Linhas são camadas (de cima para baixo, como no painel), colunas são
quadros. Cabeçalhos renomeiam inline (duplo clique, ``Enter``
confirma, ``Esc`` sai), definem duração por quadro e adicionam/removem
quadros; ``+`` anexa um quadro. Clique seleciona, ``Ctrl`` alterna
quadros descontínuos, ``Shift`` une o intervalo.
``Shift+Left``/``Shift+Right`` movem o quadro atual (dando a volta);
o menu da matriz também adiciona quadros antes/depois do atual.
Células escolhem camada × quadro ativos; vazias materializam na
primeira pintura, mostrando o último quadro não vazio (**segurar**,
o padrão) ou nada, conforme a configuração de célula vazia.

Onion skin
----------

Fantasmas dos quadros vizinhos ladeiam o atual (contagem por lado,
padrão 1 atrás e 1 adiante com matiz azul-atrás/vermelho-frente; a
alternância e o cache persistem) para manter os intervalos no
modelo.

Reprodução e duração
--------------------

O transporte toca do quadro atual, avançando pela duração de cada
quadro: segundos próprios quando definidos, senão o padrão do
projeto (**0,25 s**, editável em Editar > Configurações com seta de
redefinir, mais um campo ligado não salvo de quadros por segundo;
faixa 0,001..60 s, fps 1..24). O projeto guarda `defaultFrameDuration`
e `frameDurations` por quadro (segundos; arquivos versão 1 usavam
milissegundos). O botão no canto da
matriz, a ação ``Reproduzir/parar animação atual`` e o atalho
``Ctrl+Enter`` alternam o mesmo transporte. Durante a
reprodução, a barra de status fica vermelha; a menos que a
configuração "Permitir alterações tocando" esteja ativa, pintura,
edições, desfazer e novos projetos ficam bloqueados com um aviso
explicando o motivo. Cabeçalhos mostram
em dica quais animações incluem o quadro.

Animações nomeadas
------------------

Defina strings ``nome,loop,ping-pong,reverse,quadros`` (três flags
``true``/``false``: ``loop`` recomeça do primeiro quadro, ``ping-pong``
volta sem repetir o quadro de virada, ``reverse`` toca a lista do
último quadro de volta ao primeiro; strings legadas
``nome,loop[,backward],quadros`` com ``none``/``forward``/``ping-pong``
continuam valendo;
lista + destaque + reprodução restrita, importação de tags do Aseprite)
e exclua com confirmação. Uma faixa colapsável de etiquetas acima da
matriz mostra um colchete por sequência contínua de quadros (a primeira
sequência leva o chip com o nome; clicar seleciona a animação),
empilhados em fileiras, cada animação com uma cor aleatória editável no
diálogo de gerenciamento — onde cada linha também edita o nome
(duplicados recusados), as caixas loop/ping-pong/reverse e a sequência
de quadros/durações.
A paleta oferece menus de quadro/camada, navegação por setas e menus
de contexto para excluir em massa, duração por intervalo e duração
total (dividida igualmente).

Exportação
----------

**Arquivo > Exportar** grava quadros, arquivos animados com/sem
perdas e spritesheets (JXL, WebP, AVIF, PNG, JPEG, GIF), com ações em massa
de ajustar/cortar tudo e recarregar texturas de edições externas.
