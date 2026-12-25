// Turns the lists below into rules/ads.json. Run: node tools/build-rules.mjs
import { writeFileSync } from "node:fs";

// Ad servers, exchanges and ad widgets. Subdomains are included.
const domains = `
doubleclick.net googlesyndication.com googleadservices.com googletagservices.com adservice.google.com
2mdn.net admob.com
amazon-adsystem.com adsystem.amazon.com media.net adnxs.com adnxs-simple.com adsrvr.org
criteo.com criteo.net rubiconproject.com pubmatic.com openx.net casalemedia.com indexww.com
33across.com 3lift.com triplelift.com sharethrough.com smartadserver.com sascdn.com
taboola.com taboolasyndication.com outbrain.com outbrainimg.com revcontent.com mgid.com adskeeper.com
zergnet.com content-ad.net dianomi.com nativo.com ntv.io postrelease.com teads.tv
yieldmo.com yieldlab.net yieldlove.com sovrn.com lijit.com gumgum.com undertone.com connatix.com
bidswitch.net contextweb.com districtm.io districtm.ca emxdgt.com improvedigital.com 360yield.com
adform.net adformdsp.net adition.com adtech.de advertising.com adcolony.com adroll.com
spotxchange.com spotx.tv springserve.com tremorhub.com unrulymedia.com freewheel.tv fwmrm.net
serving-sys.com flashtalking.com innovid.com celtra.com moatads.com adsafeprotected.com doubleverify.com
rhythmone.com 1rx.io kargo.com loopme.me inmobi.com inner-active.mobi mopub.com unityads.unity3d.com
applovin.com vungle.com smaato.net startappservice.com
propellerads.com propellerclick.com popads.net popcash.net popmyads.com adcash.com adsterra.com
exoclick.com exosrv.com exdynsrv.com trafficjunky.net trafficjunky.com juicyads.com clickadu.com
hilltopads.net onclickads.net onclkds.com bidvertiser.com infolinks.com
buysellads.com buysellads.net carbonads.com carbonads.net servedby-buysellads.com ethicalads.io
adblade.com adzerk.net kevel.co adbutler.com servedbyadbutler.com adhese.com
mediavine.com adthrive.com raptive.com ezoic.net ezodn.com ezojs.com freestar.com freestar.io
playwire.com intergi.com venatusmedia.com nitropay.com snigelweb.com adsninja.ca pub.network
ads-twitter.com ads.linkedin.com ads.pinterest.com ads.reddit.com ads.tiktok.com ads.yahoo.com
gemini.yahoo.com an.yandex.ru yandexadexchange.net bat.bing.com
seedtag.com vidoomy.com primis.tech aniview.com vidazoo.com ogury.com ogury.io
justpremium.com richaudience.com smartclip.net stroeerdigitalgroup.de ligatus.com plista.com
adkernel.com adtelligent.com betweendigital.com onetag-sys.com lkqd.net onomagic.com
`.trim().split(/\s+/);

// Ad paths on sites that must otherwise keep working.
const paths = [
  "||youtube.com/pagead/", "||youtube.com/api/stats/ads", "||youtube.com/get_midroll_",
  "||google.com/pagead/", "||google.com/adsense/", "||google.com/afs/ads",
  "||bing.com/aclick", "||reddit.com/api/v2/ads", "||redditstatic.com/ads/",
];

// Never main_frame: clicking a link through an ad domain still opens it.
const resourceTypes = ["sub_frame", "script", "image", "stylesheet", "font", "object", "xmlhttprequest", "ping", "media", "websocket", "other"];

const block = (id, condition) => ({ id, priority: 1, action: { type: "block" }, condition: { ...condition, resourceTypes } });

const rules = [
  // Third party only, so an ad company's own site and dashboard still work.
  block(1, { requestDomains: [...new Set(domains)].sort(), domainType: "thirdParty" }),
  ...paths.map((urlFilter, i) => block(i + 2, { urlFilter })),
];

writeFileSync(new URL("../rules/ads.json", import.meta.url), JSON.stringify(rules, null, 1));
console.log(`${rules[0].condition.requestDomains.length} ad domains, ${paths.length} path rules`);
