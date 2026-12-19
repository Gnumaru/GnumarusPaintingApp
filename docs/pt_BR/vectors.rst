Gráficos vetoriais
===================

Um **gráfico vetorial** é um conteúdo de célula que guarda um documento
SVG que o app rasteriza de forma assíncrona numa textura derivada para
renderização, transforms, prévia, exportação e miniaturas. Ainda não há
ferramentas de edição vetorial no app: arquivos SVG são importados como
documentos inteiros e podem ser gerenciados, duplicados ou atribuídos a
outras células como qualquer conteúdo compartilhado.

Importação
----------

Use **Arquivo > Importar SVG como camada** (também a ação ``import-svg``)
ou solte um arquivo ``.svg``/``.svgz`` sobre o canvas:

* O importador do menu **Arquivo** coloca o documento na célula ativa
  quando ela está vazia; quando está ocupada, uma nova camada é
  inserida acima da camada ativa e o vetor vai para ela. Entradas
  ``.svgz`` são descompactadas com gunzip, e o XML precisa ser analisado
  com raiz ``<svg>`` ou a importação é recusada com um aviso.
* Soltar um arquivo vetorial sobre o canvas é estrito: ele só entra em
  célula vazia, senão um aviso de célula ocupada explica que é preciso
  uma célula vazia.

Antes de entrar no projeto, a origem é sanitizada removendo blocos
``<script>`` e atributos inline de handlers ``on*``, para que o
documento guardado e o rasterizador fiquem inertes. Recursos SVG não
suportados (filtros, efeitos de caminho, objetos estrangeiros, scripts,
animações SMIL e referências externas) são detectados e a importação
ainda assim tem sucesso em melhor esforço, com um aviso nomeando os
recursos detectados; esses recursos são ignorados ou renderizados em
melhor esforço em vez de reescritos. O tamanho
intrínseco de rasterização vem de ``width``/``height`` da raiz, depois
do ``viewBox``, depois de um padrão de 256 x 256, limitado a 1..4096
pixels. O nome do conteúdo é derivado do nome do arquivo sem extensão
(até 64 caracteres).

Trabalhando com células vetoriais
---------------------------------

Células vetoriais renderizam seu raster SVG na composição normal de
camadas e respeitam transforms, opacidade, modos de mesclagem e células
de animação. Ferramentas de pintura por pixel (pincel, linha, curva,
formas, balde, retoque, pincel de tiles etc.) são bloqueadas em células
vetoriais e mostram o aviso "Células de vetor não podem ser pintadas";
a mesma proteção vale para outros tipos derivados. Transforms
não-destrutivas de célula ainda posicionam e escalam o vetor
rasterizado, e o raster é regenerado sob demanda. O documento nunca é
reescrito pela pintura.

Armazenamento
-------------

**Editar > Configurações** escolhe o modo de armazenamento vetorial:

* **Arquivos SVG compactados** (padrão): um zip de arquivo único por
  vetor em ``svgs/<id>.zip`` contendo o documento SVG.
* **Arquivos SVG**: arquivos ``svgs/<id>.svg`` brutos.
* **Embutido**: a string SVG inline no arquivo de dados do projeto.

O carregamento lê cada referência de SVG guardada na forma em que foi
salva, então trocar o modo de armazenamento só afeta salvamentos
futuros; salvar num modo novo remove os arquivos obsoletos. No :doc:`content_manager` vetores aparecem na aba
Vetores com a contagem de elementos; podem ser renomeados, duplicados
(copia o código SVG) ou excluídos, desassociando conteúdos que
referenciavam o vetor. Excluir o conteúdo da célula atual pelo menu da
célula também remove a referência da célula.
