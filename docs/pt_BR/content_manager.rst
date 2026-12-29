Gerenciador de conteúdo
========================

**Arquivo > Gerenciador de conteúdo** (também a ação
``content-manager`` na paleta ``Ctrl+K``) abre um diálogo modal listando
todos os recursos do projeto atual: conteúdos de célula, texturas,
textos ricos, gráficos vetoriais, modelos 3D, HDRIs, mapas de tiles,
atlas de texturas, painéis de quadrinhos, quadros e camadas.

Abas e pesquisa
---------------

Há uma aba por tipo, cada uma com contagem ao vivo, nesta ordem:
**Camadas**, **Quadros**, **Texturas**, **Conteúdos de célula**
(selecionada ao abrir o diálogo), **Textos**, **Vetores**,
**Modelos 3D**, **HDRIs**, **Mapas de tiles**, **Atlas de texturas** e
**Painéis de quadrinhos**. Só a aba ativa
renderiza linhas, o que mantém projetos grandes responsivos. O campo de
pesquisa filtra as linhas por similaridade de nome no estilo da paleta
e combina com a aba ativa; as contagens das abas acompanham o
resultado filtrado. Quando nada corresponde, o diálogo mostra a
mensagem de lista vazia.

Cada linha traz uma miniatura quando o recurso pode ser rasterizado
(texturas, conteúdos de célula, textos, vetores, modelos 3D, HDRIs,
mapas de tiles e painéis de quadrinhos; camadas, quadros, atlas de
texturas e conteúdos de célula baseados em atlas mostram um marcador no
lugar;
camadas e quadros também omitem metadados e tamanho do payload), seu
nome, metadados específicos do tipo e o tamanho do payload (tamanho
do arquivo em disco para texturas salvas quando a pasta do projeto é
legível, ou bytes brutos em memória). Os metadados incluem resolução de
textura, contagem de caracteres de texto rico, contagem de elementos
vetoriais, formato e contagem de vértices (carregada sob demanda) de
modelos 3D, formato e dimensões de HDRI quando conhecidas, contagem e
tamanho dos tiles para mapas de tiles/atlas, e contagem de buracos para
painéis de quadrinhos. O uso aparece como
referências de célula para conteúdos, camadas e quadros, e como nomes
dos conteúdos que referenciam um recurso de payload (texturas, textos,
vetores, modelos, HDRIs, mapas de tiles, atlas e painéis); recursos sem
uso informam isso. Uma linha de conteúdo também mostra seu selo de tipo
(textura, texto, vetor, modelo 3D, HDRI, mapa de tiles, atlas, painel de
quadrinhos ou vazio).

Renomear, excluir e duplicar
----------------------------

Camadas e quadros mantêm um botão **Renomear** direto. Toda outra linha
tem um menu **Ações** com três entradas:

* **Renomear** abre um diálogo de nome (até 64 caracteres; nomes em
  branco são ignorados). O novo nome aparece imediatamente no
  gerenciador e em todo seletor que lista o recurso.
* **Excluir** abre um diálogo de confirmação com o nome do recurso e
  quantos outros recursos o usam, avisando que a operação não pode ser
  desfeita. Excluir desassocia os dependentes em vez de deixar
  referências quebradas: células usando um conteúdo excluído ficam
  vazias, conteúdos perdem a referência do payload excluído, tiles de
  atlas que usavam uma textura excluída são descartados e mapas de
  tiles cujo tileset foi excluído são removidos junto com ele. Excluir
  uma textura que pertence a uma camada é recusado com um aviso
  (exclua a camada em vez disso).
* **Duplicar** abre um pedido de nome pré-preenchido com uma cópia
  incrementada do nome de origem (por exemplo ``C1`` vira ``C2``); o
  botão de confirmar fica desabilitado enquanto o nome estiver vazio ou
  já existir no mesmo tipo. O novo recurso é uma cópia rasa: conteúdos
  de célula compartilham referências de payload e transforms, enquanto
  texturas copiam seus pixels e vetores/modelos/textos/mapas de
  tiles/atlas/painéis copiam seus dados.

Essas operações do gerenciador são administrativas e não entram no
histórico de desfazer. Edições bem-sucedidas marcam o projeto como
alterado, atualizam o painel de camadas e a matriz, e renovam o snapshot
do gerenciador.

Arquivos descobertos
--------------------

Quando o projeto vive numa pasta, abrir o gerenciador também varre as
pastas de conteúdo do projeto (``textures/``, ``texts/``, ``svgs/``,
``3dmodels/`` e ``hdri/``) em busca de arquivos que os metadados do projeto ainda
não referenciam. Só são listados arquivos do tipo certo na pasta
correspondente; companheiros de alfa, formatos obsoletos e arquivos em
pasta errada são ignorados. Cada arquivo descoberto aparece em
**Arquivos descobertos** com nome, tipo e um botão **Importar**.

Importar lê e valida o arquivo (decodificando texturas, verificando
textos/vetores/modelos) e o adiciona ao acervo do projeto sem vinculá-lo
a nenhuma célula. Falhas mostram um aviso de falha na importação e
deixam o projeto intacto; arquivos importados nesta sessão ficam ocultos
da lista de descobertos. A varredura é melhor esforço: pastas ilegíveis
simplesmente não mostram arquivos descobertos.

As miniaturas são construídas sob demanda uma vez por abertura do
diálogo e ficam em cache, então trocar de aba, digitar na pesquisa e
atualizações de fundo nunca reconstroem miniaturas inalteradas.
Operações de mutação limpam o cache afetado.
