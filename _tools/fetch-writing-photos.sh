#!/bin/sh
# Downloads the 16 Writing photos from Medium into img/writing/ so the posts no longer depend on
# Medium. Run once on the mini:  sh ~/code/samparadise.com/_tools/fetch-writing-photos.sh
# Then tell Sal "photos are downloaded" and Sal will point the pages at the local copies and publish.
# (Folders starting with _ aren't published by GitHub Pages.)
set -e
cd "$(dirname "$0")/.."
mkdir -p img/writing
base="https://miro.medium.com/v2/resize:fit:1600"
get() { curl -sSf -o "img/writing/$1" "$base/$2" && echo "ok  $1"; }

get ironman-70-3-phuket-1.jpg  '1*6VGyhT01iwYXAWX5RfAjyg.jpeg'
get ironman-70-3-phuket-2.jpg  '1*T2Ns7_EEoEa4WTMCW5HJ4A.jpeg'
get ironman-70-3-phuket-3.jpg  '1*iN_P6YbXBC3d-MZsWiqn2A.jpeg'
get ironman-70-3-phuket-4.jpg  '1*Dsnux0QK3DWhOK4Nm0xxZQ.jpeg'
get ironman-70-3-phuket-5.jpg  '1*22Bxm1hNVNHpUZD1WmyqZQ.jpeg'
get ironman-70-3-phuket-6.jpg  '1*73WcWthuZxIAmJ5ip1TplQ.jpeg'
get ironman-70-3-phuket-7.jpg  '1*xPjoaAKshkFYa9y4qKr5FQ.jpeg'
get ironman-70-3-phuket-8.jpg  '1*UU-Jgdi4XkLhGf7tIRx1tw.jpeg'
get ironman-70-3-phuket-9.jpg  '1*Oiyrrti1cRRnpOVHfbm8tg.jpeg'
get ironman-70-3-phuket-10.jpg '1*ssoXnjVLW87ZvPD0GcyK9A.jpeg'
get learning-to-fly-1.jpg      '1*gnwfzK8m7d_Ry8nfEZVxoA.jpeg'
get learning-to-fly-2.jpg      '1*b2iYF3cVOebnvBQLPg1W6g.jpeg'
get learning-to-fly-better-1.jpg '1*tVxn7Y0kZB9FxneQThPLiA.jpeg'
get learning-to-fly-better-2.jpg '1*kAEzh6Zwy9X48CyELiXCdQ.jpeg'
get learning-to-fly-better-3.jpg '1*l5RkgMoyO9JO5vjmvA1c-Q.jpeg'
get hanging-up-the-flying-shoes-1.jpg '1*-MHnA-BcwCg0kvFl2HqVZQ.jpeg'

echo "Done: $(ls img/writing | wc -l | tr -d ' ') files in img/writing"
