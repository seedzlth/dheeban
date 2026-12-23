// Topics about places, occasions and people. Same three lists as content-extra.js
// (common, medium, rare), answers separated by "،", other names by "|".
const bank = (common, medium = '', rare = '') => [common, medium, rare]
  .flatMap((list, i) => list.split(/[،\n]/).map((x) => x.trim()).filter(Boolean).map((x) => `${x}:${i + 1}:عام`))
  .join('\n');

export const grocery = bank(
  'خبز|صامولي، حليب|Milk، بيض|Eggs، رز|أرز|Rice، سكر|Sugar، ملح|Salt، ماء|موية، عصير|Juice، بيبسي|Pepsi، لبن، زبادي|Yogurt، جبن|جبنة|Cheese، شيبس|بطاطس شيبس|Chips، شوكولاتة|كاكاو|Chocolate، بسكوت|بسكويت|Biscuit، زيت|Oil، طحين|دقيق، شاي|Tea، قهوة|Coffee، مكرونة|معكرونة|Pasta',
  'علك|لبان|Gum، آيسكريم|ايسكريم|Ice cream، تونة|تونا|Tuna، صلصة طماطم|معجون طماطم، كاتشب|كتشب، مايونيز، عسل|Honey، مربى|Jam، زبدة|Butter، قشطة|Cream، إندومي|اندومي|Indomie، مناديل|Tissues، صابون|Soap، شامبو، معجون أسنان، فحم، كبريت، بطاريات|بطارية، ثلج، تمر',
  'خميرة|Yeast، نشا، بيكنج باودر|Baking powder، فانيلا، جيلي|Jelly، كريمة خفق، حليب مكثف|Condensed milk، كورن فليكس|Cornflakes، شوفان|Oats، فول|Beans، حمص معلب|حمص، ذرة معلبة|ذرة، مخلل|طرشي|Pickles، خل|Vinegar، طحينة، ليف|إسفنجة، أكياس زبالة، قصدير، معطر جو، ليمون، بصل');
export const bedroom = bank(
  'سرير|Bed، مخدة|وسادة|Pillow، بطانية|لحاف|Blanket، دولاب|خزانة|Closet، مرآة|مراية|Mirror، مكيف|AC، لمبة|نور|Light، شباك|نافذة|Window، باب|Door، ستارة|Curtain، جوال|Phone، شاحن|Charger، تسريحة|Dresser، سجادة|زولية|Carpet، ساعة|Clock، ملابس|هدوم|Clothes',
  'شرشف|ملاية|Sheet، مفرش، كومدينو|طاولة جانبية|Nightstand، أباجورة|ابجورة|Lamp، منبه|Alarm، عطر|Perfume، شماعة|علاقة|Hanger، تلفزيون|TV، ريموت|Remote، مروحة|Fan، دفاية|Heater، مكتب|Desk، كرسي|Chair، مشط|Comb، شبشب|نعال|Slippers، بيجاما|Pajamas',
  'مرتبة|Mattress، ظهر السرير، درج|Drawer، رف|Shelf، لوحة|Painting، برواز|إطار صورة|Frame، شمعة|Candle، فيش|مقبس، مرطب جو|Humidifier، دبدوب|Teddy bear، مبخرة، بشكير|منشفة|Towel، مجوهرات|ذهب|Jewelry، مكياج|Makeup، سلة غسيل، ناموسية');
export const bathroom = bank(
  'صابون|Soap، شامبو|Shampoo، منشفة|فوطة|بشكير|Towel، مغسلة|Sink، دش|Shower، مرحاض|كرسي حمام|Toilet، مرآة|مراية|Mirror، فرشة أسنان|فرشاة أسنان|Toothbrush، معجون أسنان|Toothpaste، ماء|موية|Water، باب|Door، شطاف|Bidet، مناديل|Tissues، ليفة|Loofah',
  'بانيو|Bathtub، سخان|Heater، شفاط|Fan، حنفية|صنبور|بزبوز|Tap، بلسم|Conditioner، غسول|Wash، مشط|Comb، ماكينة حلاقة|موس|Razor، كريم|لوشن|Lotion، غسالة|Washing machine، سلة غسيل، نعال|شبشب، روب|Robe، مزيل عرق|Deodorant',
  'معطر|Freshener، مطهر|ديتول|Dettol، كلوركس|Clorox، فلاش|مسحوق غسيل، سيفون|Flush، بلاعة|صفاية|Drain، رف|Shelf، علاقة مناشف|علاقة، ستارة، دعاسة|سجادة حمام|Mat، خيط أسنان|Floss، غسول فم|Mouthwash، قطن|Cotton، مقص أظافر|قلامة، ممسحة|Mop، فرشة حمام، ميزان|Scale');
export const travel = bank(
  'جواز|جواز سفر|Passport، تذكرة|Ticket، شنطة|حقيبة|Bag، ملابس|هدوم|Clothes، جوال|Phone، شاحن|Charger، فلوس|مال|كاش|Money، هوية|ID، محفظة|Wallet، نظارة|Glasses، حذاء|جزمة|Shoes، فرشة أسنان، معجون أسنان، عطر|Perfume، دواء|أدوية|Medicine',
  'تأشيرة|فيزا|Visa، بطاقة بنكية|بطاقة صراف|Card، سماعات|سماعة|Headphones، باور بانك|Power bank، لابتوب|Laptop، كاميرا|Camera، بيجاما، منشفة، مزيل عرق، شامبو، مشط، ماكينة حلاقة، مخدة رقبة|مخدة، جاكيت|Jacket، نعال، حجز فندق|حجز',
  'محول كهرباء|محول|Adapter، ميزان شنط، قفل|Lock، مظلة|شمسية|Umbrella، خريطة|Map، رخصة قيادة|رخصة|License، تأمين سفر|تأمين، كتاب|Book، مصحف، سجادة صلاة، علك، سناك|تسالي، واقي شمس|Sunscreen، نظارة شمسية، قبعة|كاب، كمامة|Mask، شنطة يد');
export const wedding = bank(
  'عروس|عروسة|Bride، عريس|معرس|Groom، فستان|Dress، كوشة، بشت|مشلح، ذبيحة، قهوة|Coffee، تمر|Dates، عشاء|Dinner، ورد|Flowers، دف|طيران، زغاريط|زغرطة|يبابة، بخور|Incense، عطر، دبلة|خاتم|Ring، ذهب|Gold، معازيم|ضيوف|Guests، تصوير|مصور|Camera، أغاني|طرب',
  'قصر أفراح|قاعة|استراحة، زفة، عرضة، كيكة|تورتة|Cake، مكياج|Makeup، تسريحة، مهر، شبكة، دعوة|كرت دعوة|بطاقة دعوة، طقاقة، مطربة، دي جي|DJ، مبخرة، عود، حلا|حلويات، عصير، كاميرا، مسرح، ثوب، شماغ',
  'ملكة|عقد قران، مأذون، غمرة، ليلة الحنا|حنا|Henna، مسكة|باقة، طرحة|Veil، توزيعات، قهوجيات|مباشرات، سامري، شيلة|شيلات، زهبة|جهاز العروس، صباحية، شهر العسل|Honeymoon، مفطح، نقطة|عانية، هدية|Gift، دلة، بيالة');
export const eid = bank(
  'عيدية، صلاة العيد|صلاة، ثوب جديد|ملابس جديدة|كسوة، حلاوة|حلويات، قهوة، تمر، معايدة|تهنئة، زيارة|زيارات، عيد الفطر|الفطر، عيد الأضحى|الأضحى، أضحية|خروف، تكبير|تكبيرات، فرحة، أهل|عائلة، أطفال|عيال، بخور، عطر',
  'كعك|معمول|Maamoul، مفطح|ذبيحة، ألعاب نارية|طراطيع|Fireworks، ملاهي، استراحة، هدايا|هدية، شوكولاتة، فطور العيد|فطور، غداء العيد، شماغ جديد|شماغ، فستان، حنا، صلة رحم، زكاة الفطر|زكاة، مصلى العيد|مصلى، سلام',
  'كليجا، دبيازة، عريكة، جريش، هريس، قرصان، عيديات الأطفال، حوامة العيد، مسحراتي، بالونات|Balloons، مسرحية، حفلة، سفر، نوم، رسالة تهنئة، دخون، العرضة|عرضة');
export const ramadan = bank(
  'صيام|صوم|Fasting، فطور|إفطار|Iftar، سحور|Suhoor، تمر، تراويح، قرآن|مصحف|ختمة، مدفع|مدفع الإفطار، هلال|Moon، فانوس|Lantern، سمبوسة|سمبوسك|Sambosa، شوربة، لقيمات|لقيمات بالعسل، فيمتو|Vimto، مسلسلات|مسلسل، أذان|أذان المغرب، صلاة',
  'قيام|القيام، ليلة القدر، زكاة، صدقة، إمساك|Imsak، مسحراتي، كنافة، قطايف، توت، قمر الدين، لبن، جريش، هريس، عيد، عمرة|Umrah، اعتكاف',
  'غبقة، قرقيعان|قرنقعوه، ثريد، تطلي|ثريد رمضان، إفطار صائم، مائدة رحمن|خيمة إفطار، وتر، دعاء، مكبوس، سوبيا، تمر هندي، كركديه، بليلة|بليله، دوام قصير، سهر، نوم');
export const traits = bank(
  'كريم|الكرم، صادق|الصدق، أمين|الأمانة، طيب|الطيبة، شجاع|الشجاعة، محترم|الاحترام، ذكي|الذكاء، متواضع|التواضع، صبور|الصبر، وفي|الوفاء، حنون|الحنان، خلوق|الأخلاق، مؤدب|الأدب، متعاون|التعاون',
  'مخلص|الإخلاص، بشوش|البشاشة، مبتسم|الابتسامة، متسامح|التسامح، رحيم|الرحمة، نشيط|النشاط، مجتهد|الاجتهاد، طموح|الطموح، حكيم|الحكمة، هادي|الهدوء، مرح|المرح، خدوم|الخدمة، شهم|الشهامة، نبيل|النبل، حليم|الحلم، عادل|العدل، واثق|الثقة',
  'كتوم|الكتمان، لبق|اللباقة، عفيف|العفة، منظم|التنظيم، دقيق|الدقة، مسؤول|المسؤولية، قنوع|القناعة، ودود|المودة، نظيف|النظافة، أنيق|الأناقة، فطين|الفطنة، جريء|الجرأة، متفائل|التفاؤل، راقي|الرقي، لطيف|اللطف، سخي|السخاء، غيور|الغيرة، صريح|الصراحة، عفوي|العفوية، مضياف|الضيافة');
export const feelings = bank(
  'فرح|فرحان|سعادة|Happy، حزن|حزين|زعل|Sad، خوف|خايف|Fear، غضب|غضبان|عصبية|Anger، حب|Love، جوع|جوعان|Hunger، عطش|عطشان|Thirst، تعب|تعبان|Tired، ملل|طفش|طفشان|Boredom، نعاس|نعسان|Sleepy، برد|بردان، حر|حران، ألم|وجع|Pain، شوق|اشتياق',
  'قلق|Worry، توتر|Stress، غيرة|Jealousy، خجل|مستحي|حيا|Shyness، حماس|متحمس|Excitement، فخر|Pride، ندم|Regret، كره|كراهية|Hate، راحة|Comfort، أمل|Hope، يأس|Despair، مفاجأة|متفاجئ|Surprise، صدمة|مصدوم|Shock، وحدة|Loneliness، اطمئنان|طمأنينة',
  'إحباط|Frustration، حيرة|محتار|Confusion، ارتباك|Nervous، حنين|Nostalgia، امتنان|Gratitude، شفقة|Pity، اشمئزاز|قرف|Disgust، حسد|Envy، رضا|Satisfaction، دهشة|Amazement، انبهار، ضيق|ضيقة، رعب|Horror، إحراج|محرج|Embarrassment، تفاؤل، تشاؤم، شماتة، لهفة، فضول|Curiosity، سلام داخلي|هدوء');
export const sea = bank(
  'سمك|سمكة|Fish، موج|أمواج|Waves، رمل|Sand، ملح|Salt، ماء|موية|Water، قارب|Boat، سفينة|Ship، قرش|Shark، حوت|Whale، دلفين|Dolphin، أخطبوط|Octopus، صدف|قواقع|Shell، مرجان|شعب مرجانية|Coral، لؤلؤ|لولو|Pearl، جزيرة|Island',
  'روبيان|ربيان|جمبري|Shrimp، سلطعون|سرطان البحر|قبقب|Crab، سلحفاة|Turtle، قنديل البحر|قنديل|Jellyfish، نجمة البحر|Starfish، حبار|Squid، غواص|Diver، صياد|Fisherman، شبكة|Net، سنارة، يخت|Yacht، مرساة|Anchor، فنار|منارة|Lighthouse، شاطئ|ساحل|Beach، أعشاب بحرية|طحالب|Seaweed',
  'حصان البحر|Seahorse، قنفذ البحر|Sea urchin، إسفنج|Sponge، استاكوزا|كركند|Lobster، محار|Oyster، غواصة|Submarine، كنز|Treasure، حطام سفينة|حطام، ميناء|Port، رصيف|Pier، عوامة|طوق نجاة|Buoy، فقمة|Seal، فظ|Walrus، حورية البحر|Mermaid، تيار|Current، مد|المد والجزر|Tide، زبد|رغوة|Foam، نورس|Seagull، جت سكي، مظلة|شمسية');
export const sky = bank(
  'شمس|Sun، قمر|Moon، نجوم|نجمة|Stars، غيم|سحاب|Cloud، طيارة|طائرة|Plane، طير|طيور|عصفور|Bird، مطر|Rain، برق|Lightning، قوس قزح|قوس المطر|Rainbow، هلال|Crescent، رعد|Thunder، دخان|Smoke',
  'صاروخ|Rocket، هليكوبتر|مروحية|Helicopter، بالون|منطاد|Balloon، طيارة ورقية|Kite، شهاب|Shooting star، قمر صناعي|Satellite، صقر|Falcon، حمام|Pigeon، نسر|Eagle، كوكب|Planet، غبار|Dust، ضباب|Fog، ثلج|Snow، برد|حالوب|Hail، ألعاب نارية|Fireworks',
  'درون|طائرة بدون طيار|Drone، باراشوت|مظلة|Parachute، مذنب|Comet، مجرة|درب التبانة|Galaxy، شفق|Aurora، كسوف|Eclipse، خسوف، خفاش|Bat، غراب|Crow، بومة|Owl، فراشة|Butterfly، نحلة|Bee، ذبابة|Fly، محطة الفضاء|Space station، المريخ|Mars، الزهرة|Venus، المشتري|Jupiter، الثريا|Pleiades، سهيل|Canopus');
export const tools = bank(
  'مطرقة|شاكوش|Hammer، مفك|Screwdriver، مسمار|Nail، برغي|Screw، منشار|Saw، دريل|Drill، زرادية|بنسة|Pliers، مفتاح|مفتاح ربط|Wrench، مقص|Scissors، متر|شريط قياس|Meter، سلم|Ladder، فرشة|Brush',
  'فأس|فاس|Axe، مسحاة|كريك|مجرفة|Shovel، مكنسة|Broom، دلو|سطل|Bucket، حبل|Rope، غراء|صمغ|Glue، لاصق|شطرطون|Tape، منجل|Sickle، خوذة|Helmet، قفازات|Gloves، ميزان ماء، سكين|Knife، إزميل|أزميل|Chisel، مبرد|File',
  'صنفرة|ورق صنفرة|Sandpaper، عربية نقل|عربانة|Wheelbarrow، معول|Pickaxe، صاروخ قص|صاروخ|Grinder، لحام|مكينة لحام|Welder، رافعة|كرين|Crane، خلاطة|Mixer، مسطرين|Trowel، زاوية|Square، ملزمة|Vise، سندان|Anvil، كماشة، رول دهان|رولة|Roller، صامولة|Nut، وردة|Washer، منفاخ|Pump، ونش، دباسة|Stapler، مكواة لحام، كشاف');
export const airport = bank(
  'طيارة|طائرة|Plane، جواز|Passport، تذكرة|Ticket، شنطة|حقيبة|Bag، مسافر|مسافرين|Passenger، طيار|Pilot، مضيفة|مضيف|Cabin crew، بوابة|Gate، صالة|Lounge، كرسي|Seat، شاشة|Screen، مطعم|Restaurant، كوفي|مقهى|Cafe، تفتيش|Security',
  'مدرج|Runway، برج المراقبة|برج|Tower، سير الشنط|سير|Belt، عربية شنط|عربة|Trolley، كاونتر|Counter، بطاقة صعود|بوردنق|Boarding pass، جمارك|Customs، جوازات|Immigration، سوق حرة|Duty free، مصلى، حمام|دورة مياه، تاكسي|Taxi، مواقف|Parking، ميزان|Scale',
  'جسر الطائرة|خرطوم، باص المطار|باص، كابتن|Captain، شرطي|شرطة، كلب بوليسي، جهاز الأشعة|أشعة، حزام|Seat belt، ساعة|Clock، مكتب الاستعلامات|استعلامات|Information، صراف|صرافة|ATM، تأجير سيارات، فندق|Hotel، وقود|تانكر، سلم الطائرة|سلم، مفقودات، ختم|Stamp');
export const mall = bank(
  'محل|محلات|Shop، مطعم|مطاعم، كوفي|مقهى، سينما|Cinema، مصعد|أصنصير|Elevator، سلم كهربائي|Escalator، حمام|دورة مياه، مواقف|Parking، ملابس|Clothes، جزم|أحذية|Shoes، عطور|Perfume، ملاهي|ألعاب، مصلى، حارس|سكيورتي|Security',
  'صيدلية|Pharmacy، مكتبة|Bookstore، محل ذهب|ذهب|مجوهرات، نظارات، ساعات، جوالات|محل جوالات، صراف|ATM، نافورة|Fountain، كاشير|Cashier، سوبرماركت|هايبر|Supermarket، آيسكريم، عربية أطفال|عربية، درج|Stairs، تخفيضات|عروض|Sale، أكياس',
  'مانيكان|Mannequin، غرفة قياس|Fitting room، استعلامات، خريطة المول|خريطة، كشك|Kiosk، مغسلة يد، آلة بيع|Vending machine، بولينج|Bowling، تزلج|Ice rink، جيم|Gym، صالون|حلاق، ألعاب فيديو، فود كورت|Food court، عامل نظافة، كاميرات|كاميرا، طفاية حريق، باب دوار، تكييف|مكيف');
export const stadium = bank(
  'كورة|كرة|Ball، لاعب|لاعبين|Player، حكم|Referee، مرمى|قول|Goal، جمهور|مشجعين|Fans، مدرب|Coach، شبكة|Net، عشب|نجيلة|Grass، صافرة|صفارة|Whistle، مدرجات|Stands، كأس|Cup، علم|Flag',
  'حارس|حارس مرمى|Goalkeeper، قفاز|قفازات|Gloves، كرت أصفر|Yellow card، كرت أحمر|Red card، شاشة|Screen، أنوار|كشافات|Lights، دكة|احتياط|Bench، قميص|فانيلة|Jersey، جزمة|حذاء|Boots، معلق|Commentator، كاميرا، خط|خطوط، زاوية|ركنية|Corner، ماء|موية',
  'رجل الراية|مساعد الحكم، الفار|VAR، طبيب|دكتور، نقالة|Stretcher، جامع الكرات|ball boy، تيفو|Tifo، طبل|طبلة، شال|وشاح|Scarf، لوحة التبديل، دائرة المنتصف|السنتر، نقطة الجزاء|Penalty spot، منطقة الجزاء|Penalty area، عارضة|Crossbar، قائم|Post، غرفة الملابس|Dressing room، ساق|واقي الساق|Shin pads، شرطة|أمن، تذكرة، بوفيه|مقصف');
export const hobbies = bank(
  'قراءة|Reading، رسم|Drawing، سباحة|Swimming، كرة قدم|كورة|Football، سفر|Travel، طبخ|Cooking، تصوير|Photography، صيد|Hunting، ألعاب فيديو|قيمنق|Gaming، ركوب الخيل|فروسية، مشي|Walking، جري|Running، كشتات|كشتة|Camping',
  'كتابة|Writing، شعر|Poetry، خياطة|Sewing، تطريز، زراعة|Gardening، صيد السمك|حداق|Fishing، تربية الحيوانات، دراجات|سيكل|Cycling، تسلق|Climbing، غوص|Diving، خط|Calligraphy، برمجة|Programming، مونتاج|Editing، تطعيس|Dune bashing، قنص|صقارة|Falconry، بلوت، شطرنج|Chess، رياضة|جيم|Gym',
  'جمع الطوابع|طوابع|Stamps، جمع العملات|عملات، نجارة|Woodwork، فخار|Pottery، كروشيه|Crochet، أوريغامي|Origami، يوغا|Yoga، تأمل|Meditation، عزف|Music، غناء|Singing، تمثيل|Acting، رصد النجوم|فلك|Astronomy، نحت|Sculpture، تنسيق الزهور، صناعة العطور، تركيب ليقو|ليقو|Lego، بازل|Puzzle، مساج، تطوع|Volunteering، تعلم لغات|لغات');
export const gulfFood = bank(
  'كبسة|Kabsa، مندي|Mandi، جريش|Jareesh، قرصان، مطازيز، سليق، مظبي، مضغوط، مفطح، هريس|Harees، سمبوسة، لقيمات، مرقوق|Margoog',
  'مكبوس|مجبوس|Machboos، مثلوثة، حنيذ|Haneeth، عريكة|Areekah، معصوب|Masoub، حنيني، كليجا|Klija، ثريد|Thareed، مقلقل، فتة، بلاليط|Balaleet، رقاق|Regag، خبز تاوه، محلى|Mahalla',
  'عصيدة|Aseeda، مرقوق باللحم، مطبق|Murtabak، فرموزة، ممروس|مراصيع، مصابيب، قشد، مراهيف، حيسة|حيس، عفيس|عفيسة، مفتوت|فتيت، مكشن، صالونة|مرق، مدفون، كبيبة|Kubeba، خمير|Khameer، جباب، خنفروش، ساقو|Sago، بثيث، مضروبة');
