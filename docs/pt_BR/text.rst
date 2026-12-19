Texto
=====

A ferramenta **texto** (gaveta/flyout de preenchimento; sem atalho de
letra) solta um conteúdo rico editável na célula ativa. Clicar numa célula
vazia cria um documento com conteúdo padrão; clicar numa célula que já
tem texto reabre seu editor. O diálogo do editor também pode ser aberto
pelo menu de contexto da célula (**Editar texto**) para conteúdos de
texto existentes.

Editor
------

O diálogo abre logo acima do texto que edita (mantendo a pré-visualização
visível) e pode ser arrastado por qualquer área livre. A linha de título
tem as abas **Editar** e **HTML**: a aba HTML mostra o código somente
leitura do painel visual e atualiza a cada edição; clicar com o botão
direito no código copia para a área de transferência com um aviso.

A barra de ferramentas oferece **negrito**, *itálico*, sublinhado, um
seletor de família de fonte do sistema, um tamanho numérico com botão
**Definir** e um seletor de cor próprio. O campo de tamanho confirma no
texto selecionado com ``Enter``, no botão Definir ou ao perder o foco sem
perder a seleção. A área editável é um painel ``contenteditable``;
conteúdo colado é sanitizado para o subconjunto de formatação suportado.
``OK`` confirma a criação ou edição (uma entrada de desfazer), enquanto
``Cancelar``/``Esc`` restaura o estado anterior e descarta uma criação
não salva.

Células de texto renderizam através de um raster 2x em cache usado pelo
canvas, transforms, prévia, exportação e miniaturas. Ferramentas de
pintura por pixel (pincel, balde, linha, curva, formas, retoque,
seleções etc.) recusam células de texto com um aviso explicando que o
texto precisa ser rasterizado primeiro. **Rasterizar texto** no menu de
contexto da célula consolida os glifos em uma textura comum pintável
(uma entrada de desfazer), depois da qual as ferramentas de pintura
funcionam normalmente.

Armazenamento
-------------

Conteúdos de texto persistem nos projetos nos modos **Embutido** (inline
no arquivo de dados do projeto, padrão), **Arquivos HTML** (um
``texts/<id>.html`` bruto por texto) ou **Arquivos HTML compactados**
(``texts/<id>.zip`` de arquivo único contendo o ``.html``
correspondente), configuráveis em **Editar > Configurações**. O
carregamento seleciona ``.html`` ou ``.zip`` pela extensão do arquivo
referenciado; trocar de modo e salvar remove arquivos obsoletos.
Arquivos corrompidos abortam a abertura do projeto com um erro claro e
deixam o projeto atual intacto. No :doc:`content_manager` textos aparecem na aba
Textos com contagem de caracteres; podem ser renomeados, duplicados ou
excluídos (desassociando conteúdos que os referenciavam).
