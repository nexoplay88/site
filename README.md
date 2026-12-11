# NexoPlay — site estático para o catálogo M3U

## Arquivos

Coloque `index.html`, `style.css`, `app.js`, `icon.svg` e `.nojekyll` na raiz do repositório `nexoplay88/site`. Depois coloque o `catalogo.json` exportado pelo aplicativo **na mesma raiz**. O site lê `./catalogo.json` automaticamente; nenhuma mudança no código é necessária a cada nova exportação.

No GitHub, abra **Settings → Pages → Build and deployment**, selecione **Deploy from a branch**, a branch principal e **/(root)**. O endereço esperado para um site de projeto é `https://nexoplay88.github.io/site/` (sujeito à configuração da conta e do repositório).

O ZIP entregue contém somente os arquivos do site. Ele não inclui um catálogo de exemplo e não contém as URLs privadas dos seus servidores. Antes de publicar o JSON, você pode clicar em **Carregar um JSON neste dispositivo** na tela inicial para pré-visualizar um arquivo local.

## Recursos

- Página inicial com destaque usando a imagem de fundo, fileiras de filmes e séries, busca e layout para computador e celular.
- Páginas de detalhes com capa, fundo, lista de temporadas e miniaturas dos episódios.
- Player HTML5 com controles, retomada do ponto assistido, próximo episódio, cópia do link e abertura externa.
- Minha lista e progresso salvos no navegador com `localStorage`.
- Uma única entrada por filme e episódio, conforme o `catalogo-m3u-v2` gerado pelo aplicativo 0.3.0.

## Limitações importantes

**O GitHub Pages publica os arquivos do site para a internet.** Mesmo um repositório de origem privado pode produzir um site público. O `catalogo.json` contém as URLs finais de reprodução, que podem expirar ou conter tokens. Qualquer pessoa com acesso ao site poderá ler esse JSON e os links. Para manter links e credenciais privados, é necessário um servidor com autenticação e geração de links sob demanda; um site estático não pode ocultá-los.

Alguns links podem falhar no navegador por prazo de validade, restrição do servidor, formato de vídeo ou bloqueio de conteúdo HTTP em uma página HTTPS. Refaça o teste no aplicativo e exporte um JSON novo quando links temporários expirarem. O site não armazena nem converte vídeos.

O catálogo atual não exporta sinopse, elenco e gênero do Cinemeta. O site usa título, capa, imagem de fundo, miniaturas e temporadas que já estão no JSON; quando uma imagem está ausente, mostra um cartão com o título.
