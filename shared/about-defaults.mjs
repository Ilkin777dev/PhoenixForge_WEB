const section = (id, type, values) => ({
  id,
  type,
  visible: true,
  eyebrow: '',
  title: '',
  text: '',
  image: '',
  buttonText: '',
  buttonUrl: '',
  secondText: '',
  secondUrl: '',
  limit: 6,
  items: [],
  ...values,
});

export const aboutDefault = {
  socials: [],

  blocks: [
    section('about-hero', 'hero', {
      eyebrow: 'PHOENIX FORGE / HAQQIMIZDA',

      title: 'Sənin ideyan.\nSənin üslubun.',

      text:
        'PHOENIX FORGE fərdi görünüş və dizayn üzərində qurulan brenddir. ' +
        'Airsoft avadanlıqları, elektronika və idman əşyaları üçün rəng ' +
        'və naxış seçimlərini bir araya gətiririk.\n\n' +
        'Hazır konseptlərdən ilhamlana və ya öz istədiyin görünüşlə ' +
        'müraciət edə bilərsən. Məqsədimiz seçdiyin əşyanın görünüşündə ' +
        'sənin xarakterini əks etdirməkdir.',

      image: '/brand/about-background.jpg',

      imageAlt:
        'Taktiki geyim və avadanlıqlarda təbii rəng palitrası',

      caption: 'RƏNG / XARAKTER / DETAL',

      tags: [
        'FƏRDİ DİZAYN',
        'PAINTJOB',
        'EXTERNAL TUNING',
      ],

      buttonText: 'Kataloqu kəşf et ↗',
      buttonUrl: '/catalog',

      secondText: '3D-də rəngləri sına',
      secondUrl: '/studio',

      thirdText: 'Təhvil verilmiş işlər ↗',
      thirdUrl: '/completed-works',
    }),

    section('about-story', 'text', {
      eyebrow: 'BİZİM YANAŞMAMIZ',

      title: 'Görünüş bir detaldan başlayır.',

      text:
        'Bir rəng, fərqli bir naxış və ya bir neçə tonun uyğunluğu ' +
        'əşyanın bütün xarakterini dəyişə bilər. Bizim üçün fərdi ' +
        'dizayn bu seçimləri bir bütöv görünüşə çevirmək deməkdir.\n\n' +
        'Mono, Combo və Camo istiqamətləri fərqli vizual yanaşmalar ' +
        'arasında seçim etməyə imkan verir. Əsas olan sənin hansı ' +
        'görünüşü istədiyini anlamaq və tətbiq imkanını əvvəlcədən ' +
        'dəqiqləşdirməkdir.',
    }),

    section('about-directions', 'steps', {
      eyebrow: 'PHNX / İSTİQAMƏTLƏR',

      title: 'Üç istiqamət. Fərqli seçimlər.',

      buttonText: 'Bölməyə bax ↗',
      buttonUrl: '/catalog',

      items: [
        {
          title: 'PAINTJOB',

          text:
            'Ov və Airsoft, elektronika və idman əşyaları üçün rəng ' +
            'və naxış istiqamətləri. Mono, Combo və Camo seçimlərindən ' +
            'öz üslubuna uyğun ilham tap.',

          url: '/catalog/category/paintjob',
        },
        {
          title: 'EXTERNAL TUNING',

          text:
            'CQB, Field və Recon bölmələrində xarici görünüş üçün ' +
            'seçimləri kəşf et. Bəyəndiyin konseptin avadanlığına ' +
            'uyğunluğunu bizimlə dəqiqləşdir.',

          url: '/catalog/category/external-tuning',
        },
        {
          title: 'SHOP',

          text:
            'Airsoft, poster və 3D çap bölmələrinə bir yerdən bax. ' +
            'Məhsulun detalları və mövcudluğu barədə məlumat almaq ' +
            'üçün bizimlə əlaqə saxla.',

          url: '/catalog/category/shop',
        },
      ],
    }),

    section('about-advantages', 'steps', {
      eyebrow: 'NİYƏ PHOENIX FORGE?',

      title: 'Seçimini asanlaşdıran üstünlüklər.',

      items: [
        {
          title: 'İdeyana uyğun yanaşma',

          text:
            'Hazır konseptlə müraciət edə və ya öz rənglərini, ' +
            'istədiyin naxışı və ilham aldığın nümunələri paylaşa bilərsən.',
        },
        {
          title: 'Seçim üçün aydın struktur',

          text:
            'Kataloq istiqamətlərə və alt bölmələrə ayrılıb. ' +
            'Marağını çəkən dizaynları tapmaq və müxtəlif ' +
            'yanaşmaları müqayisə etmək rahatdır.',
        },
        {
          title: 'Rəngləri 3D-də sına',

          text:
            'Saytdakı AR-15 modeli üzərində rəng birləşmələrini yoxla. ' +
            'Üçrəngli kamuflyaj palitrası ilə istədiyin görünüşü ' +
            'daha aydın ifadə et.',
        },
        {
          title: 'Birbaşa ünsiyyət',

          text:
            'Saytdakı forma və ya Instagram vasitəsilə bizə yaz. ' +
            'Tətbiq imkanı, işin həcmi və qiymət barədə ' +
            'detalları birlikdə dəqiqləşdirək.',
        },
      ],
    }),

    section('about-process', 'steps', {
      eyebrow: 'İDEYADAN KONSEPTƏ',

      title: 'Birlikdə dəqiqləşdirək.',

      text:
        'Başlamaq üçün bütün detalları hazır bilməyinə ehtiyac yoxdur. ' +
        'Bir foto, rəng palitrası və ya sadəcə istədiyin üslub ' +
        'söhbətə başlamaq üçün kifayətdir.',

      image: '/brand/contact-background.jpg',

      imageAlt:
        'Yaşıl və qum tonlarında kamuflyaj görünüşü',

      caption: 'FƏRDİ GÖRÜNÜŞ ÜÇÜN İLHAM',

      items: [
        {
          title: 'İlhamını paylaş',

          text:
            'Bəyəndiyin rəngləri, nümunələri və ya kataloqdakı konsepti seç.',
        },
        {
          title: 'Detalları dəqiqləşdir',

          text:
            'Əşyanı, istədiyin görünüşü və tətbiq imkanını bizimlə müzakirə et.',
        },
        {
          title: 'Konsepti razılaşdır',

          text:
            'Dizayn, işin həcmi, müddət və qiymət barədə razılığa gələk.',
        },
      ],
    }),

    section('about-partners', 'steps', {
      eyebrow: 'PHNX / PARTNYORLAR',

      title: 'Partnyorlarımız.',

      text: 'Partnyor məlumatları tezliklə əlavə ediləcək.',

      items: [],
    }),

    section('about-cta', 'banner', {
      eyebrow: 'PHNX / LET’S CREATE',

      title: 'Öz ideyanla gəl.',

      text:
        'İstədiyin görünüşü bizimlə paylaş və detalları birlikdə müzakirə edək.',

      buttonText: 'Bizimlə əlaqə saxla ↗',
      buttonUrl: '/contact',

      secondText: 'Instagram-da yaz',
      secondUrl: 'https://www.instagram.com/phnx.forge/',
    }),
  ],
};

// Только нетронутая начальная заглушка заменяется
// существующим содержимым страницы в редакторе.
export function isAboutPlaceholder(document, revision) {
  const block = document?.blocks?.[0];

  return (
    revision === 0 &&
    document?.blocks?.length === 1 &&
    block?.id === 'intro' &&
    block.title === 'Haqqımızda' &&
    block.text === '' &&
    block.image === '' &&
    block.buttonText === '' &&
    block.secondText === '' &&
    block.items?.length === 0
  );
}