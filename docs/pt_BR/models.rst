Modelos 3D
===========

Um **modelo 3D** é um conteúdo de célula que guarda um arquivo de modelo
e o renderiza através de um raster assíncrono fora da tela (câmera
ajustada, alvo de 512 pixels) que alimenta a composição do canvas,
transforms, prévia, exportação e miniaturas. Modelos podem ser orbitados
no lugar com a ferramenta **Transformar modelo 3D** ou explorados com a
**Câmera de voo**.

Importação
----------

Use **Arquivo > Importar modelo 3D como camada** (também a ação
``import-3d-model``) ou solte um arquivo de modelo sobre o canvas. Os
formatos suportados são ``.glb``, ``.gltf``, ``.obj``, ``.stl``,
``.ply``, ``.fbx``, ``.dae``, ``.3mf``, ``.amf`` e Blender ``.blend``.
Os loaders nativos do three.js são carregados sob demanda na primeira
vez que são necessários.

* O importador do menu **Arquivo** coloca o modelo numa célula ativa
  vazia; quando a célula já tem conteúdo, uma nova camada é inserida
  acima da camada ativa e o modelo vai para ela. O nome do conteúdo é o
  nome do arquivo sem extensão (até 64 caracteres).
* Soltar um arquivo de modelo sobre o canvas é estrito: ele só entra em
  célula vazia, senão um aviso de célula ocupada pede uma.
* Extensões não suportadas, arquivos vazios e modelos ilegíveis mostram
  um aviso de erro e não importam nada. Para arquivos ``.blend``,
  problemas de versão e compressão são informados antes da conversão:
  só são aceitos arquivos Blender 5.x descompactados (salve novamente
  com Compress File desligado); malhas com texturas PNG/JPEG embutidas,
  UVs, cores de vértice e luzes pontuais/spot/direcionais (luzes de
  área e tipos desconhecidos viram luzes pontuais) são convertidas em
  memória para glb, enquanto
  armaduras, animações, modificadores e curvas são ignorados. Arquivos
  sem cena ou sem nenhuma malha são recusados com uma mensagem.

Sombreamento e renderização
---------------------------

Cada modelo tem um modo de iluminação. O seletor **Iluminação 3D** da
barra do editor e o padrão em **Editar > Configurações** escolhem entre:

* **Sem luz (cores chapadas)** (padrão): desenha texturas e cores de
  vértice diretamente, sem luzes de cena.
* **Com luz (luzes da cena)**: sombreia com as luzes do arquivo
  importado, adicionando uma luz direcional de reserva quando o arquivo
  não tem nenhuma.

A configuração vale para modelos recém-importados e para modelos
tocados pelas ferramentas de transformação 3D ou câmera de voo; é
guardada por modelo, nunca altera o arquivo do modelo, e prévia e
exportação a seguem. Ferramentas de pintura são bloqueadas em células de
modelo com um aviso ("Células de modelo 3D não podem ser pintadas").
Transforms não-destrutivas de célula ainda posicionam/escalam o modelo
rasterizado.

O arquivo do modelo é sempre armazenado cru em
``3dmodels/<id>.<ext>``. No :doc:`content_manager` modelos aparecem na
aba Modelos 3D com formato, vértices contados sob demanda e tamanho do
arquivo; podem ser renomeados, duplicados (copia os bytes do modelo e a
vista) ou excluídos, desassociando conteúdos que referenciavam o
modelo.

Ferramenta Transformar modelo 3D
--------------------------------

A ferramenta da frente da gaveta de modelos (sem atalho; ação
``tool-modeltransform``) exige uma célula com modelo 3D ativa, senão
mostra um aviso pedindo para selecionar uma. Ela orbita o modelo no
lugar:

* Arrastar com o botão esquerdo orbita o modelo (ambos os eixos seguem
  o arrasto), a roda do mouse dá zoom na distância e arrastar com o
  botão direito faz pan.
* ``R`` redefine a vista para o ângulo 3/4 clássico. A barra de opções
  mostra a leitura ao vivo ``az/el/dist`` mais botões **Resetar**,
  **OK** e **Cancelar** com dicas.
* ``Enter`` confirma a vista atual e ``Esc`` cancela; trocar de
  ferramenta confirma automaticamente. Uma vista confirmada é guardada
  por modelo (``view`` nos dados do projeto), é desfazível/refazível
  ("Vista de modelo 3D" no histórico de desfazer) e sobrevive a
  salvar/reabrir.

Câmera de voo
-------------

A ferramenta **Câmera de voo** fica na mesma gaveta (sem atalho; ação
``tool-flycam``) e também precisa de uma célula com modelo 3D ativa.
Ela voa livremente ao redor do modelo:

* Arraste para olhar ao redor (arrastar para cima olha para cima).
* ``W``/``A``/``S``/``D`` movem frente/esquerda/trás/direita,
  ``Q``/``E`` descem/sobem, ``Z``/``C`` orbitam esquerda/direita,
  ``J``/``L`` giram no lugar e ``I``/``K`` inclinam (arfagem)
  cima/baixo. Segurar uma tecla de movimento continua movendo a uma
  taxa constante até soltar (voo 2 unidades/s, giro/órbita 60 graus/s,
  arfagem 45 graus/s); a arfagem limita a mais ou menos 89 graus e a
  guinada é ilimitada.
* ``R`` redefine a pose; ``Esc`` sai da ferramenta. Enquanto voa, outros
  atalhos do editor ficam suprimidos (combinações com Ctrl continuam
  funcionando).
* A barra de opções mostra leitura ao vivo de guinada/arfagem/posição e
  um botão Resetar. A pose de voo é salva no conteúdo da célula
  (``flyCam`` nos dados do projeto), então reentrar retoma de onde
  parou após salvar/reabrir. É transitória e não tem histórico de
  desfazer.
