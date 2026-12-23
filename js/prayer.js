(function () {
  'use strict';

  function city(id, name, nameEn, country, cc, group, lat, lng, tz) {
    return {
      id: id,
      name: name,
      nameEn: nameEn,
      country: country,
      countryCode: cc,
      group: group,
      lat: lat,
      lng: lng,
      tz: tz
    };
  }

  const CITY_GROUPS = [
    ['eg', 'مصر (27 محافظة)'],
    ['gcc', 'السعودية ودول الخليج'],
    ['arab', 'باقي الدول العربية'],
    ['world', 'مدن عالمية كبرى']
  ];

  const CITIES = [
    // ---- Egypt (27 Governorates - Default) ----
    city('eg-cairo', 'القاهرة', 'Cairo', 'مصر', 'EG', 'eg', 30.0444, 31.2357, 'Africa/Cairo'),
    city('eg-giza', 'الجيزة', 'Giza', 'مصر', 'EG', 'eg', 30.0131, 31.2089, 'Africa/Cairo'),
    city('eg-alex', 'الإسكندرية', 'Alexandria', 'مصر', 'EG', 'eg', 31.2001, 29.9187, 'Africa/Cairo'),
    city('eg-asyut', 'أسيوط', 'Asyut', 'مصر', 'EG', 'eg', 27.1809, 31.1837, 'Africa/Cairo'),
    city('eg-dakahlia', 'المنصورة (الدقهلية)', 'Mansoura Dakahlia', 'مصر', 'EG', 'eg', 31.0409, 31.3785, 'Africa/Cairo'),
    city('eg-sharqia', 'الزقازيق (الشرقية)', 'Zagazig Sharqia', 'مصر', 'EG', 'eg', 30.5877, 31.5020, 'Africa/Cairo'),
    city('eg-qalyubia', 'بنها (القليوبية)', 'Banha Qalyubia', 'مصر', 'EG', 'eg', 30.4660, 31.1849, 'Africa/Cairo'),
    city('eg-gharbia', 'طنطا (الغربية)', 'Tanta Gharbia', 'مصر', 'EG', 'eg', 30.7865, 31.0004, 'Africa/Cairo'),
    city('eg-monufia', 'شبين الكوم (المنوفية)', 'Shibin El Kom Monufia', 'مصر', 'EG', 'eg', 30.5503, 31.0094, 'Africa/Cairo'),
    city('eg-beheira', 'دمنهور (البحيرة)', 'Damanhur Beheira', 'مصر', 'EG', 'eg', 31.0341, 30.4682, 'Africa/Cairo'),
    city('eg-kafr', 'كفر الشيخ', 'Kafr El Sheikh', 'مصر', 'EG', 'eg', 31.1107, 30.9388, 'Africa/Cairo'),
    city('eg-damietta', 'دمياط', 'Damietta', 'مصر', 'EG', 'eg', 31.4165, 31.8133, 'Africa/Cairo'),
    city('eg-portsaid', 'بورسعيد', 'Port Said', 'مصر', 'EG', 'eg', 31.2653, 32.3019, 'Africa/Cairo'),
    city('eg-ismailia', 'الإسماعيلية', 'Ismailia', 'مصر', 'EG', 'eg', 30.5965, 32.2715, 'Africa/Cairo'),
    city('eg-suez', 'السويس', 'Suez', 'مصر', 'EG', 'eg', 29.9668, 32.5498, 'Africa/Cairo'),
    city('eg-fayoum', 'الفيوم', 'Fayoum', 'مصر', 'EG', 'eg', 29.3084, 30.8428, 'Africa/Cairo'),
    city('eg-benisuef', 'بني سويف', 'Beni Suef', 'مصر', 'EG', 'eg', 29.0661, 31.0994, 'Africa/Cairo'),
    city('eg-minya', 'المنيا', 'Minya', 'مصر', 'EG', 'eg', 28.1099, 30.7503, 'Africa/Cairo'),
    city('eg-sohag', 'سوهاج', 'Sohag', 'مصر', 'EG', 'eg', 26.5591, 31.6957, 'Africa/Cairo'),
    city('eg-qena', 'قنا', 'Qena', 'مصر', 'EG', 'eg', 26.1551, 32.7160, 'Africa/Cairo'),
    city('eg-luxor', 'الأقصر', 'Luxor', 'مصر', 'EG', 'eg', 25.6872, 32.6396, 'Africa/Cairo'),
    city('eg-aswan', 'أسوان', 'Aswan', 'مصر', 'EG', 'eg', 24.0889, 32.8998, 'Africa/Cairo'),
    city('eg-redsea', 'الغردقة (البحر الأحمر)', 'Hurghada Red Sea', 'مصر', 'EG', 'eg', 27.2579, 33.8116, 'Africa/Cairo'),
    city('eg-matrouh', 'مرسى مطروح', 'Marsa Matrouh', 'مصر', 'EG', 'eg', 31.3543, 27.2373, 'Africa/Cairo'),
    city('eg-nsinai', 'العريش (شمال سيناء)', 'Arish North Sinai', 'مصر', 'EG', 'eg', 31.1316, 33.7984, 'Africa/Cairo'),
    city('eg-ssinai', 'شرم الشيخ (جنوب سيناء)', 'Sharm El Sheikh South Sinai', 'مصر', 'EG', 'eg', 27.9158, 34.3300, 'Africa/Cairo'),
    city('eg-newvalley', 'الخارجة (الوادي الجديد)', 'Kharga New Valley', 'مصر', 'EG', 'eg', 25.4390, 30.5586, 'Africa/Cairo'),

    // ---- GCC (Saudi Arabia, UAE, Kuwait, Qatar, Bahrain, Oman) ----
    city('sa-makkah', 'مكة المكرمة', 'Makkah Mecca', 'السعودية', 'SA', 'gcc', 21.4225, 39.8262, 'Asia/Riyadh'),
    city('sa-madinah', 'المدينة المنورة', 'Madinah Medina', 'السعودية', 'SA', 'gcc', 24.4672, 39.6111, 'Asia/Riyadh'),
    city('sa-riyadh', 'الرياض', 'Riyadh', 'السعودية', 'SA', 'gcc', 24.7136, 46.6753, 'Asia/Riyadh'),
    city('sa-jeddah', 'جدة', 'Jeddah', 'السعودية', 'SA', 'gcc', 21.5433, 39.1728, 'Asia/Riyadh'),
    city('sa-dammam', 'الدمام', 'Dammam', 'السعودية', 'SA', 'gcc', 26.4207, 50.0888, 'Asia/Riyadh'),
    city('sa-khobar', 'الخبر', 'Khobar', 'السعودية', 'SA', 'gcc', 26.2172, 50.1971, 'Asia/Riyadh'),
    city('sa-taif', 'الطائف', 'Taif', 'السعودية', 'SA', 'gcc', 21.2703, 40.4158, 'Asia/Riyadh'),
    city('sa-tabuk', 'تبوك', 'Tabuk', 'السعودية', 'SA', 'gcc', 28.3838, 36.5550, 'Asia/Riyadh'),
    city('sa-abha', 'أبها', 'Abha', 'السعودية', 'SA', 'gcc', 18.2164, 42.5053, 'Asia/Riyadh'),
    city('sa-buraidah', 'بريدة', 'Buraidah', 'السعودية', 'SA', 'gcc', 26.3260, 43.9750, 'Asia/Riyadh'),
    city('sa-hail', 'حائل', 'Hail', 'السعودية', 'SA', 'gcc', 27.5114, 41.7208, 'Asia/Riyadh'),
    city('sa-jazan', 'جازان', 'Jazan', 'السعودية', 'SA', 'gcc', 16.8892, 42.5511, 'Asia/Riyadh'),
    city('sa-najran', 'نجران', 'Najran', 'السعودية', 'SA', 'gcc', 17.5656, 44.2289, 'Asia/Riyadh'),

    city('ae-dubai', 'دبي', 'Dubai', 'الإمارات', 'AE', 'gcc', 25.2048, 55.2708, 'Asia/Dubai'),
    city('ae-abudhabi', 'أبوظبي', 'Abu Dhabi', 'الإمارات', 'AE', 'gcc', 24.4539, 54.3773, 'Asia/Dubai'),
    city('ae-sharjah', 'الشارقة', 'Sharjah', 'الإمارات', 'AE', 'gcc', 25.3463, 55.4209, 'Asia/Dubai'),
    city('ae-ajman', 'عجمان', 'Ajman', 'الإمارات', 'AE', 'gcc', 25.4052, 55.5136, 'Asia/Dubai'),
    city('ae-rak', 'رأس الخيمة', 'Ras Al Khaimah', 'الإمارات', 'AE', 'gcc', 25.8007, 55.9762, 'Asia/Dubai'),
    city('ae-fujairah', 'الفجيرة', 'Fujairah', 'الإمارات', 'AE', 'gcc', 25.1288, 56.3265, 'Asia/Dubai'),
    city('ae-alain', 'العين', 'Al Ain', 'الإمارات', 'AE', 'gcc', 24.2075, 55.7447, 'Asia/Dubai'),

    city('kw-city', 'مدينة الكويت', 'Kuwait City', 'الكويت', 'KW', 'gcc', 29.3759, 47.9774, 'Asia/Kuwait'),
    city('kw-hawalli', 'حولي', 'Hawalli', 'الكويت', 'KW', 'gcc', 29.3328, 48.0286, 'Asia/Kuwait'),
    city('kw-salmiya', 'السالمية', 'Salmiya', 'الكويت', 'KW', 'gcc', 29.3339, 48.0761, 'Asia/Kuwait'),
    city('kw-jahra', 'الجهراء', 'Jahra', 'الكويت', 'KW', 'gcc', 29.3375, 47.6581, 'Asia/Kuwait'),
    city('kw-ahmadi', 'الأحمدي', 'Ahmadi', 'الكويت', 'KW', 'gcc', 29.0769, 48.0839, 'Asia/Kuwait'),

    city('qa-doha', 'الدوحة', 'Doha', 'قطر', 'QA', 'gcc', 25.2854, 51.5310, 'Asia/Qatar'),
    city('qa-rayyan', 'الريان', 'Al Rayyan', 'قطر', 'QA', 'gcc', 25.2919, 51.4244, 'Asia/Qatar'),
    city('qa-wakrah', 'الوكرة', 'Al Wakrah', 'قطر', 'QA', 'gcc', 25.1715, 51.6034, 'Asia/Qatar'),
    city('qa-khor', 'الخور', 'Al Khor', 'قطر', 'QA', 'gcc', 25.6804, 51.4969, 'Asia/Qatar'),

    city('bh-manama', 'المنامة', 'Manama', 'البحرين', 'BH', 'gcc', 26.2285, 50.5860, 'Asia/Bahrain'),
    city('bh-riffa', 'الرفاع', 'Riffa', 'البحرين', 'BH', 'gcc', 26.1300, 50.5550, 'Asia/Bahrain'),
    city('bh-muharraq', 'المحرق', 'Muharraq', 'البحرين', 'BH', 'gcc', 26.2572, 50.6119, 'Asia/Bahrain'),

    city('om-muscat', 'مسقط', 'Muscat', 'عُمان', 'OM', 'gcc', 23.5880, 58.3829, 'Asia/Muscat'),
    city('om-salalah', 'صلالة', 'Salalah', 'عُمان', 'OM', 'gcc', 17.0151, 54.0924, 'Asia/Muscat'),
    city('om-sohar', 'صحار', 'Sohar', 'عُمان', 'OM', 'gcc', 24.3419, 56.7094, 'Asia/Muscat'),
    city('om-nizwa', 'نزوى', 'Nizwa', 'عُمان', 'OM', 'gcc', 22.9333, 57.5333, 'Asia/Muscat'),

    // ---- Levant, Iraq, Yemen & North Africa ----
    city('jo-amman', 'عمّان', 'Amman', 'الأردن', 'JO', 'arab', 31.9454, 35.9284, 'Asia/Amman'),
    city('jo-irbid', 'إربد', 'Irbid', 'الأردن', 'JO', 'arab', 32.5568, 35.8469, 'Asia/Amman'),
    city('jo-zarqa', 'الزرقاء', 'Zarqa', 'الأردن', 'JO', 'arab', 32.0728, 36.0880, 'Asia/Amman'),

    city('ps-jerusalem', 'القدس', 'Jerusalem Al Quds', 'فلسطين', 'PS', 'arab', 31.7683, 35.2137, 'Asia/Hebron'),
    city('ps-gaza', 'غزة', 'Gaza', 'فلسطين', 'PS', 'arab', 31.5017, 34.4668, 'Asia/Hebron'),
    city('ps-ramallah', 'رام الله', 'Ramallah', 'فلسطين', 'PS', 'arab', 31.9038, 35.2034, 'Asia/Hebron'),
    city('ps-nablus', 'نابلس', 'Nablus', 'فلسطين', 'PS', 'arab', 32.2211, 35.2544, 'Asia/Hebron'),

    city('lb-beirut', 'بيروت', 'Beirut', 'لبنان', 'LB', 'arab', 33.8938, 35.5018, 'Asia/Beirut'),
    city('lb-tripoli', 'طرابلس', 'Tripoli Lebanon', 'لبنان', 'LB', 'arab', 34.4367, 35.8497, 'Asia/Beirut'),

    city('sy-damascus', 'دمشق', 'Damascus', 'سوريا', 'SY', 'arab', 33.5138, 36.2765, 'Asia/Damascus'),
    city('sy-aleppo', 'حلب', 'Aleppo', 'سوريا', 'SY', 'arab', 36.2021, 37.1343, 'Asia/Damascus'),
    city('sy-homs', 'حمص', 'Homs', 'سوريا', 'SY', 'arab', 34.7324, 36.7137, 'Asia/Damascus'),

    city('iq-baghdad', 'بغداد', 'Baghdad', 'العراق', 'IQ', 'arab', 33.3152, 44.3661, 'Asia/Baghdad'),
    city('iq-basra', 'البصرة', 'Basra', 'العراق', 'IQ', 'arab', 30.5085, 47.7804, 'Asia/Baghdad'),
    city('iq-erbil', 'أربيل', 'Erbil', 'العراق', 'IQ', 'arab', 36.1911, 44.0092, 'Asia/Baghdad'),
    city('iq-mosul', 'الموصل', 'Mosul', 'العراق', 'IQ', 'arab', 36.3350, 43.1189, 'Asia/Baghdad'),

    city('ye-sanaa', 'صنعاء', 'Sanaa', 'اليمن', 'YE', 'arab', 15.3694, 44.1910, 'Asia/Aden'),
    city('ye-aden', 'عدن', 'Aden', 'اليمن', 'YE', 'arab', 12.7855, 45.0187, 'Asia/Aden'),
    city('ye-taiz', 'تعز', 'Taiz', 'اليمن', 'YE', 'arab', 13.5795, 44.0209, 'Asia/Aden'),

    city('ly-tripoli', 'طرابلس', 'Tripoli Libya', 'ليبيا', 'LY', 'arab', 32.8872, 13.1913, 'Africa/Tripoli'),
    city('ly-benghazi', 'بنغازي', 'Benghazi', 'ليبيا', 'LY', 'arab', 32.1194, 20.0868, 'Africa/Tripoli'),

    city('tn-tunis', 'تونس', 'Tunis', 'تونس', 'TN', 'arab', 36.8065, 10.1815, 'Africa/Tunis'),
    city('tn-sfax', 'صفاقس', 'Sfax', 'تونس', 'TN', 'arab', 34.7406, 10.7603, 'Africa/Tunis'),

    city('dz-algiers', 'الجزائر', 'Algiers', 'الجزائر', 'DZ', 'arab', 36.7538, 3.0588, 'Africa/Algiers'),
    city('dz-oran', 'وهران', 'Oran', 'الجزائر', 'DZ', 'arab', 35.6971, -0.6308, 'Africa/Algiers'),
    city('dz-constantine', 'قسنطينة', 'Constantine', 'الجزائر', 'DZ', 'arab', 36.3650, 6.6147, 'Africa/Algiers'),

    city('ma-rabat', 'الرباط', 'Rabat', 'المغرب', 'MA', 'arab', 34.0209, -6.8416, 'Africa/Casablanca'),
    city('ma-casablanca', 'الدار البيضاء', 'Casablanca', 'المغرب', 'MA', 'arab', 33.5731, -7.5898, 'Africa/Casablanca'),
    city('ma-marrakech', 'مراكش', 'Marrakech', 'المغرب', 'MA', 'arab', 31.6295, -7.9811, 'Africa/Casablanca'),
    city('ma-fes', 'فاس', 'Fes', 'المغرب', 'MA', 'arab', 34.0181, -5.0078, 'Africa/Casablanca'),
    city('ma-tangier', 'طنجة', 'Tangier', 'المغرب', 'MA', 'arab', 35.7595, -5.8340, 'Africa/Casablanca'),

    city('sd-khartoum', 'الخرطوم', 'Khartoum', 'السودان', 'SD', 'arab', 15.5007, 32.5599, 'Africa/Khartoum'),
    city('sd-omdurman', 'أم درمان', 'Omdurman', 'السودان', 'SD', 'arab', 15.6445, 32.4777, 'Africa/Khartoum'),

    city('mr-nouakchott', 'نواكشوط', 'Nouakchott', 'موريتانيا', 'MR', 'arab', 18.0735, -15.9582, 'Africa/Nouakchott'),

    // ---- Major International Cities ----
    city('tr-istanbul', 'إسطنبول', 'Istanbul', 'تركيا', 'TR', 'world', 41.0082, 28.9784, 'Europe/Istanbul'),
    city('tr-ankara', 'أنقرة', 'Ankara', 'تركيا', 'TR', 'world', 39.9334, 32.8597, 'Europe/Istanbul'),
    city('tr-bursa', 'بورصة', 'Bursa', 'تركيا', 'TR', 'world', 40.1885, 29.0610, 'Europe/Istanbul'),

    city('gb-london', 'لندن', 'London', 'المملكة المتحدة', 'GB', 'world', 51.5074, -0.1278, 'Europe/London'),
    city('gb-birmingham', 'برمنغهام', 'Birmingham', 'المملكة المتحدة', 'GB', 'world', 52.4862, -1.8904, 'Europe/London'),
    city('gb-manchester', 'مانشستر', 'Manchester', 'المملكة المتحدة', 'GB', 'world', 53.4808, -2.2426, 'Europe/London'),

    city('fr-paris', 'باريس', 'Paris', 'فرنسا', 'FR', 'world', 48.8566, 2.3522, 'Europe/Paris'),
    city('fr-lyon', 'ليون', 'Lyon', 'فرنسا', 'FR', 'world', 45.7640, 4.8357, 'Europe/Paris'),
    city('fr-marseille', 'مارسيليا', 'Marseille', 'فرنسا', 'FR', 'world', 43.2965, 5.3698, 'Europe/Paris'),

    city('de-berlin', 'برلين', 'Berlin', 'ألمانيا', 'DE', 'world', 52.5200, 13.4050, 'Europe/Berlin'),
    city('de-frankfurt', 'فرانكفورت', 'Frankfurt', 'ألمانيا', 'DE', 'world', 50.1109, 8.6821, 'Europe/Berlin'),
    city('de-munich', 'ميونخ', 'Munich', 'ألمانيا', 'DE', 'world', 48.1351, 11.5820, 'Europe/Berlin'),

    city('us-newyork', 'نيويورك', 'New York', 'الولايات المتحدة', 'US', 'world', 40.7128, -74.0060, 'America/New_York'),
    city('us-dearborn', 'ديربورن / ديترويت', 'Dearborn Detroit', 'الولايات المتحدة', 'US', 'world', 42.3223, -83.1763, 'America/Detroit'),
    city('us-chicago', 'شيكاغو', 'Chicago', 'الولايات المتحدة', 'US', 'world', 41.8781, -87.6298, 'America/Chicago'),
    city('us-houston', 'هيوستن', 'Houston', 'الولايات المتحدة', 'US', 'world', 29.7604, -95.3698, 'America/Chicago'),
    city('us-losangeles', 'لوس أنجلوس', 'Los Angeles', 'الولايات المتحدة', 'US', 'world', 34.0522, -118.2437, 'America/Los_Angeles'),

    city('ca-toronto', 'تورونتو', 'Toronto', 'كندا', 'CA', 'world', 43.6532, -79.3832, 'America/Toronto'),
    city('ca-montreal', 'مونتريال', 'Montreal', 'كندا', 'CA', 'world', 45.5017, -73.5673, 'America/Toronto'),
    city('ca-vancouver', 'فانكوفر', 'Vancouver', 'كندا', 'CA', 'world', 49.2827, -123.1207, 'America/Vancouver'),

    city('my-kualalumpur', 'كوالالمبور', 'Kuala Lumpur', 'ماليزيا', 'MY', 'world', 3.1390, 101.6869, 'Asia/Kuala_Lumpur'),
    city('id-jakarta', 'جاكرتا', 'Jakarta', 'إندونيسيا', 'ID', 'world', -6.2088, 106.8456, 'Asia/Jakarta'),

    city('pk-karachi', 'كراتشي', 'Karachi', 'باكستان', 'PK', 'world', 24.8607, 67.0011, 'Asia/Karachi'),
    city('pk-lahore', 'لاهور', 'Lahore', 'باكستان', 'PK', 'world', 31.5204, 74.3587, 'Asia/Karachi'),
    city('pk-islamabad', 'إسلام آباد', 'Islamabad', 'باكستان', 'PK', 'world', 33.6844, 73.0479, 'Asia/Karachi'),

    city('in-delhi', 'نيودلهي', 'New Delhi', 'الهند', 'IN', 'world', 28.6139, 77.2090, 'Asia/Kolkata'),
    city('in-mumbai', 'مومباي', 'Mumbai', 'الهند', 'IN', 'world', 19.0760, 72.8777, 'Asia/Kolkata'),
    city('in-hyderabad', 'حيدر آباد', 'Hyderabad', 'الهند', 'IN', 'world', 17.3850, 78.4867, 'Asia/Kolkata')
  ];

  const METHODS = [
    [5, 'الهيئة المصرية العامة للمساحة'],
    [4, 'تقويم أم القرى (مكة المكرمة)'],
    [6, 'هيئة دبي'],
    [7, 'وزارة الأوقاف الكويتية'],
    [8, 'التقويم القطري'],
    [3, 'رابطة العالم الإسلامي'],
    [9, 'رئاسة الشؤون الدينية التركية'],
    [2, 'الجمعية الإسلامية بأمريكا الشمالية (ISNA)'],
    [1, 'جامعة العلوم الإسلامية بكراتشي']
  ];

  let times = [];
  let calcDate = '';
  let timerStarted = false;
  let adhanAudio = null;
  let qiblaBearing = null;
  let orientationHandler = null;
  let cityFilterQuery = '';
  let cityListOpen = false;
  let gpsGen = 0;

  function sanitizeLabel(val, maxLen) {
    return String(val || '')
      .replace(/[<>'"`\\]/g, '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen || 60);
  }

  function escHtml(val) {
    if (window.NoorApp && window.NoorApp.escHtml) return window.NoorApp.escHtml(val);
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime12(hh, mm) {
    const period = hh >= 12 ? 'م' : 'ص';
    const h12 = hh % 12 || 12;
    return String(h12).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + '\u00A0' + period;
  }

  function findCity(val) {
    if (!val) return CITIES[0];
    const q = String(val).trim();
    const ql = q.toLowerCase();
    for (let i = 0; i < CITIES.length; i++) {
      if (CITIES[i].id === q || CITIES[i].name === q) return CITIES[i];
    }
    for (let i = 0; i < CITIES.length; i++) {
      if (CITIES[i].nameEn.toLowerCase() === ql || CITIES[i].name.indexOf(q) === 0) return CITIES[i];
    }
    return CITIES[0];
  }

  function getDefaultMethodForCountry(cc) {
    if (cc === 'EG' || cc === 'SD' || cc === 'LY' || cc === 'SY' || cc === 'LB' || cc === 'IQ') return 5;
    if (cc === 'SA') return 4;
    if (cc === 'AE') return 6;
    if (cc === 'KW') return 7;
    if (cc === 'QA') return 8;
    if (cc === 'TR') return 9;
    if (cc === 'US' || cc === 'CA') return 2;
    if (cc === 'PK' || cc === 'IN') return 1;
    return 3;
  }

  function inferMethodByCoords(lat, lng) {
    // Check smaller Gulf territories before the wider Saudi Arabia box
    if (lat >= 28.5 && lat <= 30.2 && lng >= 46.5 && lng <= 48.6) return 7; // Kuwait
    if (lat >= 24.4 && lat <= 26.3 && lng >= 50.6 && lng <= 51.7) return 8; // Qatar
    if (lat >= 22.5 && lat <= 26.2 && lng >= 51.5 && lng <= 56.5) return 6; // UAE
    if (lat >= 22 && lat <= 33 && lng >= 24 && lng <= 37) return 5; // Egypt
    if (lat >= 16 && lat <= 32.5 && lng >= 34 && lng <= 55.5) return 4; // Saudi
    if (lat >= 36 && lat <= 42.2 && lng >= 25.8 && lng <= 44.8) return 9; // Turkey
    if (lat >= 15 && lat <= 72 && lng >= -168 && lng <= -52) return 2; // North America
    if (lat >= 6 && lat <= 37 && lng >= 60.5 && lng <= 97.5) return 1; // Pakistan / India
    return 3; // MWL default worldwide
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function findNearestCity(lat, lng) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < CITIES.length; i++) {
      const d = haversineKm(lat, lng, CITIES[i].lat, CITIES[i].lng);
      if (d < bestDist) {
        bestDist = d;
        best = CITIES[i];
      }
    }
    return { city: best, distKm: bestDist };
  }

  function getMethodLabel(methodId) {
    const id = Number(methodId || 5);
    for (let i = 0; i < METHODS.length; i++) {
      if (METHODS[i][0] === id) return METHODS[i][1];
    }
    return METHODS[0][1];
  }

  function getTz() {
    const S = window.NoorApp.S;
    if (S.useGps && S.gps) {
      if (S.gps.tz) return S.gps.tz;
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
      } catch (e) {
        return 'Africa/Cairo';
      }
    }
    const c = findCity(S.city);
    return c.tz || 'Africa/Cairo';
  }

  function getParts(date, tz) {
    try {
      const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      const partsList = fmt.formatToParts(date);
      const p = {};
      for (let i = 0; i < partsList.length; i++) {
        p[partsList[i].type] = partsList[i].value;
      }
      const hh = Number(p.hour) % 24;
      const mm = Number(p.minute);
      const ss = Number(p.second);
      return {
        year: Number(p.year),
        month: Number(p.month),
        day: Number(p.day),
        dateStr: p.year + '-' + p.month + '-' + p.day,
        hhmm: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
        time12: formatTime12(hh, mm),
        sec: hh * 3600 + mm * 60 + ss
      };
    } catch (e) {
      const hh = date.getHours();
      const mm = date.getMinutes();
      const ss = date.getSeconds();
      const yr = date.getFullYear();
      const mo = String(date.getMonth() + 1).padStart(2, '0');
      const dy = String(date.getDate()).padStart(2, '0');
      return {
        year: yr,
        month: date.getMonth() + 1,
        day: date.getDate(),
        dateStr: yr + '-' + mo + '-' + dy,
        hhmm: String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'),
        time12: formatTime12(hh, mm),
        sec: hh * 3600 + mm * 60 + ss
      };
    }
  }

  function getCoords() {
    const S = window.NoorApp.S;
    if (S.useGps && S.gps && typeof S.gps.lat === 'number' && typeof S.gps.lng === 'number') {
      const label = S.gps.name
        ? (S.gps.country ? S.gps.name + '، ' + S.gps.country : S.gps.name)
        : ('موقعي الحالي (' + S.gps.lat.toFixed(2) + '، ' + S.gps.lng.toFixed(2) + ')');
      return {
        name: label,
        country: S.gps.country || '',
        countryCode: S.gps.countryCode || '',
        lat: S.gps.lat,
        lng: S.gps.lng,
        tz: getTz(),
        isGps: true
      };
    }
    const c = findCity(S.city);
    return {
      id: c.id,
      name: c.name + '، ' + c.country,
      shortName: c.name,
      country: c.country,
      countryCode: c.countryCode,
      lat: c.lat,
      lng: c.lng,
      tz: c.tz,
      isGps: false
    };
  }

  function getParams() {
    const S = window.NoorApp.S;
    const lib = window.adhan;
    const methodId = Number(S.m || 5);
    let params;
    switch (methodId) {
      case 4: params = lib.CalculationMethod.UmmAlQura(); break;
      case 6: params = lib.CalculationMethod.Dubai(); break;
      case 7: params = lib.CalculationMethod.Kuwait(); break;
      case 8: params = lib.CalculationMethod.Qatar(); break;
      case 3: params = lib.CalculationMethod.MuslimWorldLeague(); break;
      case 9: params = lib.CalculationMethod.Turkey(); break;
      case 2: params = lib.CalculationMethod.NorthAmerica(); break;
      case 1: params = lib.CalculationMethod.Karachi(); break;
      case 5:
      default: params = lib.CalculationMethod.Egyptian(); break;
    }
    params.madhab = S.madhab === 'hanafi' ? lib.Madhab.Hanafi : lib.Madhab.Shafi;
    // Single rounding source for hero, list, widget and notifications:
    // adhan-js nearest-minute, pinned explicitly (not left to the
    // library default) and re-applied in calculateForOffset below.
    if (lib.Rounding) params.rounding = lib.Rounding.Nearest;
    return params;
  }

  /* شفافية الحساب: كل قيمة معروضة هنا مقروءة من كائن الإعدادات
     الفعلي الذي يحسب به التطبيق (getParams → مكتبة Adhan.js)،
     لا أرقام مكتوبة يدويًا قد تنفصل عن الحساب. عامل ظل العصر هو
     تعريف المذهب نفسه في المكتبة: الجمهور = طول الظل مرة واحدة،
     الحنفي = مرتين. قاعدة خطوط العرض العليا هي قيمة المكتبة
     الافتراضية في الإعدادات، ولا تعمل إلا حيث لا تبلغ الشمس
     زاوية الشفق صيفًا. */
  const HIGH_LAT_LABEL = {
    middleofthenight: 'منتصف الليل (يُقسَّم الليل نصفين)',
    seventhofthenight: 'سُبع الليل',
    twilightangle: 'زاوية الشفق (نسبة من الليل بقدر الزاوية)'
  };
  const ADJ_LABEL = {
    fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر',
    asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء'
  };

  function calcInfo() {
    const S = window.NoorApp.S;
    if (typeof window.adhan === 'undefined') return null;
    let params;
    try { params = getParams(); } catch (e) { return null; }
    const loc = getCoords();
    const adjustments = [];
    const adj = params.methodAdjustments || {};
    Object.keys(ADJ_LABEL).forEach(function (k) {
      const v = Number(adj[k]);
      if (Number.isFinite(v) && v !== 0) adjustments.push({ name: ADJ_LABEL[k], minutes: v });
    });
    return {
      methodId: Number(S.m || 5),
      methodLabel: getMethodLabel(S.m || 5),
      methodAuto: !S.mManual,
      fajrAngle: Number(params.fajrAngle),
      ishaAngle: Number(params.ishaAngle),
      ishaInterval: Number(params.ishaInterval) || 0,
      madhab: params.madhab === 'hanafi' ? 'hanafi' : 'shafi',
      asrFactor: params.madhab === 'hanafi' ? 2 : 1,
      highLatitudeRule: String(params.highLatitudeRule || ''),
      latitude: loc.lat,
      highLatApplies: Math.abs(loc.lat) >= 48,
      adjustments: adjustments,
      rounding: String(params.rounding || '')
    };
  }

  function transparencyHtml() {
    const info = calcInfo();
    const N = window.NoorApp.N;
    if (!info) {
      return '<div class="card prayer-calc-card"><b>كيف تُحسب المواقيت؟</b>' +
        '<p class="mut" style="margin-bottom:0">مكتبة الحساب لم تُحمَّل بعد على هذا الجهاز، فلا نعرض أرقامًا غير مؤكدة. ' +
        'الأوقات تقريبية، راجع مسجدك/دار الإفتاء.</p></div>';
    }
    const deg = function (v) { return '<bdi dir="ltr">' + N(String(v)) + '°</bdi>'; };
    const ishaText = info.ishaInterval > 0
      ? 'العشاء: بعد المغرب بـ <bdi dir="ltr">' + N(info.ishaInterval) + '</bdi> دقيقة (لا زاوية في هذه الطريقة)'
      : 'زاوية العشاء: ' + deg(info.ishaAngle) + ' تحت الأفق';
    const adjText = info.adjustments.length
      ? info.adjustments.map(function (a) {
          return a.name + ' <bdi dir="ltr">' + (a.minutes > 0 ? '+' : '') + N(a.minutes) + '</bdi> دقيقة';
        }).join('، ')
      : 'لا تعديلات دقائق إضافية في هذه الطريقة';
    const hlrLabel = HIGH_LAT_LABEL[info.highLatitudeRule] || info.highLatitudeRule;
    return '<div class="card prayer-calc-card">' +
      '<b>' + window.NoorApp.icon('clock', 18) + ' كيف تُحسب مواقيتك؟ (شفافية الحساب)</b>' +
      '<p class="mut" style="margin:4px 0 8px">الأرقام التالية مقروءة من إعدادات الحساب الفعلية في التطبيق ' +
      '(مكتبة Adhan.js على جهازك، دون إنترنت)، وتتغير فورًا إذا غيّرت الطريقة أو مذهب العصر.</p>' +
      '<div class="prayer-calc-rows">' +
        '<div class="row prayer-calc-row"><span>طريقة الحساب الحالية</span><b>' + escHtml(info.methodLabel) +
          (info.methodAuto ? ' (تلقائي حسب الدولة)' : ' (اخترتها يدويًا)') + '</b></div>' +
        '<div class="row prayer-calc-row"><span>زاوية الفجر</span><b>' + deg(info.fajrAngle) + ' تحت الأفق</b></div>' +
        '<div class="row prayer-calc-row"><span>العشاء</span><b>' + ishaText + '</b></div>' +
        '<div class="row prayer-calc-row"><span>العصر</span><b>' +
          (info.madhab === 'hanafi' ? 'الحنفي' : 'الجمهور (الشافعي/المالكي/الحنبلي)') +
          ' — عامل الظل <bdi dir="ltr">' + N(info.asrFactor) + '</bdi>' +
          (info.asrFactor === 2 ? ' (ظل الشيء مثليه)' : ' (ظل الشيء مثله)') + '</b></div>' +
        '<div class="row prayer-calc-row"><span>تعديلات الدقائق في الطريقة</span><b>' + adjText + '</b></div>' +
        '<div class="row prayer-calc-row"><span>خطوط العرض العليا</span><b>' +
          (info.highLatApplies
            ? 'قاعدة «' + escHtml(hlrLabel) + '» — موقعك الحالي على خط عرض <bdi dir="ltr">' +
              N(Math.abs(info.latitude).toFixed(1)) + '°</bdi>، فقد تعمل صيفًا حين لا تبلغ الشمس زاوية الشفق'
            : 'قاعدة «' + escHtml(hlrLabel) + '» مضبوطة في الحساب، ولا تلزم في موقعك الحالي ' +
              '(خط عرض <bdi dir="ltr">' + N(Math.abs(info.latitude).toFixed(1)) + '°</bdi>)؛ تلزم فقط قرب القطبين صيفًا') +
          '</b></div>' +
      '</div>' +
      '<p class="mut" style="margin-bottom:0">ببساطة: الفجر والعشاء يُحسبان من زاوية الشمس تحت الأفق، ' +
      'والظهر من زوال الشمس، والعصر من طول الظل، والمغرب من الغروب؛ وتُقرَّب النتائج لأقرب دقيقة. ' +
      '<b>الأوقات تقريبية، راجع مسجدك/دار الإفتاء</b> — خاصة للصيام، فإعلان دار الإفتاء هو المعتمد لا حساب التطبيق.</p>' +
    '</div>';
  }

  function calculateForOffset(dayOffset) {
    if (typeof window.adhan === 'undefined') return [];
    const tz = getTz();
    const parts = getParts(new Date(), tz);
    const loc = getCoords();
    const coords = new window.adhan.Coordinates(loc.lat, loc.lng);
    const params = getParams();
    // إضافة أيام تقويمية (لا 24 ساعة) حتى لا يتكرر يوم عند تغيير التوقيت الصيفي
    const dateForDay = new Date(parts.year, parts.month - 1, parts.day + (dayOffset || 0), 12, 0, 0);
    const pt = new window.adhan.PrayerTimes(coords, dateForDay, params);

    const pairs = [
      ['الفجر', pt.fajr],
      ['الشروق', pt.sunrise],
      ['الظهر', pt.dhuhr],
      ['العصر', pt.asr],
      ['المغرب', pt.maghrib],
      ['العشاء', pt.isha]
    ];
    return pairs.map(function (pair) {
      // Derive EVERY field from one nearest-minute Date so the hero,
      // the list, the widget and scheduled notifications can never
      // disagree by a minute through separate truncation/rounding.
      const rounded = new Date(Math.round(pair[1].getTime() / 60000) * 60000);
      const p = getParts(rounded, tz);
      return { name: pair[0], time: p.time12, time24: p.hhmm, sec: p.sec, date: rounded };
    });
  }

  function getWidgetDateStr(date, N) {
    try {
      const tz = getTz();
      const hFmt = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn', {
        month: 'short',
        day: 'numeric',
        timeZone: tz
      });
      const g = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: tz
      }).format(date);
      // Omit the Hijri part rather than show a substituted calendar.
      if (hFmt.resolvedOptions().calendar !== 'islamic-umalqura') return g;
      return hFmt.format(date) + ' · ' + g;
    } catch (e) {
      return N(calcDate);
    }
  }

  function syncWidgetData() {
    try {
      const cap = window.Capacitor;
      const prefs = cap && cap.Plugins && cap.Plugins.Preferences;
      if (!prefs || typeof prefs.set !== 'function' || !times.length) return;
      const N = window.NoorApp.N;
      const loc = getCoords();
      const prayers = [];
      for (let i = 0; i < times.length; i++) {
        const p = times[i];
        prayers.push({
          name: p.name,
          time12: N(p.time),
          epochMs: p.date.getTime()
        });
      }
      const tom = calculateForOffset(1);
      const tomFajr = tom && tom.length ? tom[0] : null;
      const S = window.NoorApp.S;
      const payload = {
        cityName: loc.shortName || loc.name,
        fullLocation: loc.name,
        dateStr: getWidgetDateStr(new Date(), N),
        updatedAt: Date.now(),
        prayers: prayers,
        tomorrowFajrTime12: tomFajr ? N(tomFajr.time) : '',
        tomorrowFajrEpochMs: tomFajr ? tomFajr.date.getTime() : 0,
        // مدخلات الحساب نفسها: الودجت الأصلي يعيد حساب مواقيت كل
        // يوم بنفسه من هذه القيم، فلا يتجمد على لقطة يوم واحد إذا
        // لم يُفتح التطبيق أيامًا. اللقطة أعلاه تبقى احتياطًا فقط
        // لنسخة ودجت أقدم أو مدخلات ناقصة.
        calc: {
          lat: loc.lat,
          lng: loc.lng,
          tz: getTz(),
          methodId: Number(S.m || 5),
          madhab: S.madhab === 'hanafi' ? 'hanafi' : 'shafi'
        }
      };
      prefs.set({
        key: 'noor_widget_prayer_v1',
        value: JSON.stringify(payload)
      }).catch(function () {});
    } catch (e) {}
  }

  function calculateToday() {
    if (typeof window.adhan === 'undefined') return [];
    const tz = getTz();
    const nowParts = getParts(new Date(), tz);
    times = calculateForOffset(0);
    calcDate = nowParts.dateStr;
    syncWidgetData();
    return times;
  }

  function arDigits(x) {
    return String(x).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }

  function shortCd(c) {
    const m = /^(\d+):(\d+):(\d+)$/.exec(String(c || ''));
    if (!m) return c;
    const h = +m[1], mi = +m[2];
    if (h > 0) return arDigits(h) + ' س ' + arDigits(mi) + ' د';
    if (mi > 0) return arDigits(mi) + ' د';
    return arDigits(+m[3]) + ' ث';
  }

  // «العشاء قبل 5 دقائق» — نفس قاعدة الودجت: أول 30 دقيقة بعد الصلاة
  // تحلّ محل كبسولة «باقي …» فقط، واسم/وقت الصلاة القادمة يبقيان البطل.
  // الشروق ليس صلاة فلا يدخل. قبل الفجر لا توجد صلاة سابقة في قائمة اليوم
  // (عشاء أمس غير محسوب هنا ولا في الودجت) فلا تظهر العبارة.
  function elapsedText(name, mins) {
    if (mins <= 0) return name + ' الآن';
    if (mins === 1) return name + ' قبل دقيقة';
    if (mins === 2) return name + ' قبل دقيقتين';
    if (mins <= 10) return name + ' قبل ' + arDigits(mins) + ' دقائق';
    return name + ' قبل ' + arDigits(mins) + ' دقيقة';
  }


  // إمساك/إفطار من نفس مواقيت المدينة الحالية (فجر/مغرب اليوم،
  // وفجر الغد بعد المغرب) — لا حساب منفصل ولا مصدر خارجي.
  function fastingInfo() {
    try {
      if (!times.length) calculateToday();
      if (!times.length) return null;
      const fajr = times.find(function (x) { return x.name === 'الفجر'; });
      const maghrib = times.find(function (x) { return x.name === 'المغرب'; });
      const isha = times.find(function (x) { return x.name === 'العشاء'; });
      if (!fajr || !maghrib || !isha) return null;
      const nowMs = Date.now();
      if (nowMs < fajr.date.getTime()) {
        return { state: 'beforeFajr', fajr: fajr.time, maghrib: maghrib.time, isha: isha.time,
          remainingMs: fajr.date.getTime() - nowMs };
      }
      if (nowMs < maghrib.date.getTime()) {
        return { state: 'fasting', fajr: fajr.time, maghrib: maghrib.time, isha: isha.time,
          remainingMs: maghrib.date.getTime() - nowMs };
      }
      const tomorrow = calculateForOffset(1);
      const tomFajr = tomorrow && tomorrow.find(function (x) { return x.name === 'الفجر'; });
      return { state: 'afterMaghrib', fajr: tomFajr ? tomFajr.time : fajr.time,
        maghrib: maghrib.time, isha: isha.time,
        remainingMs: tomFajr ? tomFajr.date.getTime() - nowMs : 0 };
    } catch (e) { return null; }
  }

  function getNextPrayerInfo() {
    if (!times.length) calculateToday();
    if (!times.length) return null;
    const tz = getTz();
    const nowDate = new Date();
    const now = getParts(nowDate, tz);
    if (now.dateStr !== calcDate) calculateToday();

    const nowMs = nowDate.getTime();
    let next = times.find(function (p) { return p.name !== 'الشروق' && p.date.getTime() > nowMs; });
    let isTomorrow = false;
    if (!next) {
      // After Isha the next prayer is tomorrow's Fajr, which can differ
      // by a minute from today's Fajr in the list below — label it
      // «غدًا» instead of looking like a rounding inconsistency. Both
      // values come from the same calculateForOffset/adhan rounding.
      const tomorrow = calculateForOffset(1);
      if (tomorrow && tomorrow.length) { next = tomorrow[0]; isTomorrow = true; }
    }
    if (!next) next = times[0];

    let prev = null;
    for (let i = 0; i < times.length; i++) {
      const p = times[i];
      if (p.name !== 'الشروق' && p.date.getTime() <= nowMs &&
          (!prev || p.date.getTime() >= prev.date.getTime())) prev = p;
    }
    let elapsed = null;
    if (prev && nowMs - prev.date.getTime() < 30 * 60000) {
      const mins = Math.floor((nowMs - prev.date.getTime()) / 60000);
      elapsed = { name: prev.name, minutes: mins, text: elapsedText(prev.name, mins) };
    }

    let remSec = Math.round((next.date.getTime() - nowMs) / 1000);
    if (remSec < 1) remSec = Math.max(1, next.sec + 86400 - now.sec);

    const h = Math.floor(remSec / 3600);
    const m = Math.floor((remSec % 3600) / 60);
    const s = remSec % 60;
    const pad = function (x) { return String(x).padStart(2, '0'); };
    return {
      name: next.name,
      displayName: isTomorrow ? next.name + ' (غدًا)' : next.name,
      isTomorrow: isTomorrow,
      time: next.time,
      countdown: pad(h) + ':' + pad(m) + ':' + pad(s),
      countdownShort: h > 0 ? (arDigits(h) + ' س ' + arDigits(m) + ' د') : (m > 0 ? arDigits(m) + ' د' : arDigits(s) + ' ث'),
      elapsed: elapsed,
      nowParts: now
    };
  }


  /* ===== موثوقية الأذان: أوضاع لكل صلاة + سجل إطلاق محلي =====
     الوضع لكل صلاة: adhan (أذان كامل) / notify (تنبيه فقط) /
     silent (صامت). السجل محلي فقط (noor_adhan_log_v1)، لا يدخل
     النسخة الاحتياطية لأنه خاص بهذا الجهاز، وتمسحه إعادة الضبط. */
  const PRAYER_NAMES = ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'];
  const ADHAN_LOG_KEY = 'noor_adhan_log_v1';

  function prayerMode(name) {
    const S = window.NoorApp.S;
    const v = S.n && S.n.modes ? S.n.modes[name] : null;
    return (v === 'notify' || v === 'silent') ? v : 'adhan';
  }

  function setPrayerMode(name, mode) {
    const S = window.NoorApp.S;
    if (PRAYER_NAMES.indexOf(name) === -1) return;
    if (mode !== 'adhan' && mode !== 'notify' && mode !== 'silent') return;
    if (!S.n) S.n = { on: false, adhan: true, pre: 0, vol: 1, sound: 'adhan1' };
    if (!S.n.modes || typeof S.n.modes !== 'object') S.n.modes = {};
    S.n.modes[name] = mode;
    window.NoorApp.sv();
    scheduleNativeNotifications();
    const labels = { adhan: 'أذان كامل', notify: 'تنبيه فقط', silent: 'صامت' };
    window.NoorApp.toast(name + ': ' + labels[mode]);
    refreshReliabilityUi();
  }

  function readAdhanLog() {
    try {
      const raw = JSON.parse(localStorage.getItem(ADHAN_LOG_KEY) || 'null');
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        return {
          scheduledAt: Number(raw.scheduledAt) || 0,
          scheduledCount: Number(raw.scheduledCount) || 0,
          nextName: String(raw.nextName || '').slice(0, 20),
          nextAt: Number(raw.nextAt) || 0,
          tz: String(raw.tz || '').slice(0, 60),
          lastTestAt: Number(raw.lastTestAt) || 0,
          fired: Array.isArray(raw.fired) ? raw.fired.slice(0, 20) : []
        };
      }
    } catch (e) {}
    return { scheduledAt: 0, scheduledCount: 0, nextName: '', nextAt: 0, tz: '', lastTestAt: 0, fired: [] };
  }

  function writeAdhanLog(log) {
    try { localStorage.setItem(ADHAN_LOG_KEY, JSON.stringify(log)); } catch (e) {}
  }

  function deviceTzName() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; }
  }

  function logScheduled(count, nextName, nextAtMs) {
    const log = readAdhanLog();
    log.scheduledAt = Date.now();
    log.scheduledCount = count || 0;
    log.nextName = nextName || '';
    log.nextAt = nextAtMs || 0;
    log.tz = deviceTzName();
    writeAdhanLog(log);
  }

  // تسجيل إطلاق/ملاحظة مرور وقت صلاة، بلا تكرار لنفس الصلاة والدقيقة.
  function logFired(name, atMs, src) {
    if (!name || !atMs) return;
    const log = readAdhanLog();
    const minute = Math.round(atMs / 60000);
    const dup = log.fired.some(function (f) {
      return f && f.name === name && Math.round((Number(f.at) || 0) / 60000) === minute;
    });
    if (dup) return;
    log.fired.unshift({ name: String(name).slice(0, 20), at: atMs, observedAt: Date.now(), src: String(src || '').slice(0, 30) });
    log.fired = log.fired.slice(0, 20);
    writeAdhanLog(log);
  }

  // عند فتح التطبيق/عودته للمقدمة: إن مرّ وقت صلاة اليوم نلاحظه
  // في السجل (حتى لو لم نكن حاضرين لحظة الإطلاق).
  function observePassedPrayers() {
    try {
      if (!times.length) calculateToday();
      const nowMs = Date.now();
      for (let i = 0; i < times.length; i++) {
        const p = times[i];
        if (p.name === 'الشروق') continue;
        const at = p.date.getTime();
        if (at <= nowMs && nowMs - at <= 12 * 3600000) logFired(p.name, at, 'observed');
      }
    } catch (e) {}
  }

  // قناة أندرويد صوتها ثابت بعد إنشائها، لذا قناة لكل صوت/وضع:
  // تبديل الصوت أو إيقافه أو «تنبيه فقط» لا يرث صوت قناة قديمة.
  function adhanChannelId() {
    const S = window.NoorApp.S;
    if (!S.n || S.n.adhan === false) return 'noor-prayer-quiet';
    return S.n.sound === 'adhan2' ? 'noor-prayer-adhan2' : 'noor-prayer-adhan1';
  }

  async function ensureChannels(ln) {
    if (!ln.createChannel) return;
    const S = window.NoorApp.S;
    const soundFile = S.n && S.n.adhan !== false
      ? (S.n.sound === 'adhan2' ? 'adhan2.mp3' : 'adhan1.mp3') : undefined;
    const defs = [
      { id: adhanChannelId(), name: 'مواقيت الصلاة والأذان', importance: 5, visibility: 1, vibration: true, sound: soundFile },
      { id: 'noor-prayer-alert', name: 'تنبيهات الصلاة (بدون أذان)', importance: 4, visibility: 1, vibration: true }
    ];
    for (let i = 0; i < defs.length; i++) {
      try { await ln.createChannel(defs[i]); } catch (e) {}
    }
  }

  function getNativeNotif() {
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.LocalNotifications) {
      return cap.Plugins.LocalNotifications;
    }
    return null;
  }

  async function scheduleNativeNotifications() {
    const ln = getNativeNotif();
    const S = window.NoorApp.S;
    if (!ln) {
      // ويب: لا جدولة نظام؛ المراقبة داخل الصفحة فقط. نسجّل الفحص
      // بصراحة (0 مجدول) حتى لا يبدو السجل وكأن شيئًا جُدوِل.
      logScheduled(0, '', 0);
      return;
    }
    const N = window.NoorApp.N;
    try {
      const cancelList = [];
      // النطاق القديم (100-139) حتى لا تتكرر تنبيهات النسخة السابقة بعد التحديث
      for (let id = 100; id < 140; id++) cancelList.push({ id: id });
      // النطاق الجديد: 14 يومًا × 5 صلوات × (الوقت + تنبيه مسبق) = 140 معرّفًا
      for (let id = 1000; id < 1140; id++) cancelList.push({ id: id });
      for (let id = 2000; id < 2028; id++) cancelList.push({ id: id }); // تنبيهات رمضان الاختيارية
      await ln.cancel({ notifications: cancelList });
      if (!S.n || !S.n.on) { logScheduled(0, '', 0); return; }

      const soundFile = S.n.adhan ? (S.n.sound === 'adhan2' ? 'adhan2.mp3' : 'adhan1.mp3') : undefined;
      await ensureChannels(ln);

      const loc = getCoords();
      const items = [];
      const qDeg = (typeof window.adhan !== 'undefined')
      ? Math.round(window.adhan.Qibla(new window.adhan.Coordinates(loc.lat, loc.lng)))
      : null;
    const nowMs = Date.now();

      // جدولة 14 يومًا مقدمًا حتى لا تنقطع التنبيهات إن لم يُفتح التطبيق
      for (let dayOff = 0; dayOff < 14; dayOff++) {
        const dayTimes = calculateForOffset(dayOff);
        let prayerIndex = 0;
        for (let i = 0; i < dayTimes.length; i++) {
          const p = dayTimes[i];
          if (p.name === 'الشروق') continue;
          // معرّف ثابت لكل صلاة: الأساس للوقت، والأساس+1 للتنبيه المسبق
          const baseId = 1000 + dayOff * 10 + prayerIndex * 2;
          prayerIndex++;
          const mode = prayerMode(p.name);
          if (mode === 'silent') continue;
          const tMs = p.date.getTime();
          if (tMs > nowMs + 5000) {
            items.push({
              id: baseId,
              title: 'حان الآن موعد ' + p.name,
              body: p.name + ' (' + N(p.time) + ') – ' + loc.name,
              channelId: mode === 'notify' ? 'noor-prayer-alert' : adhanChannelId(),
              sound: mode === 'notify' ? undefined : soundFile,
              extra: { noorAdhan: 1, prayer: p.name, time: p.time, mode: mode },
              schedule: { at: p.date, allowWhileIdle: true }
            });
          }
          if (S.n.pre) {
            const preMs = tMs - Number(S.n.pre) * 60000;
            if (preMs > nowMs + 5000) {
              items.push({
                id: baseId + 1,
                title: 'بقي ' + N(S.n.pre) + ' دقيقة على ' + p.name,
                body: p.name + ' الساعة ' + N(p.time) + ' – ' + loc.name,
                channelId: 'noor-prayer-alert',
                extra: { noorPre: 1, prayer: p.name, time: p.time },
                schedule: { at: new Date(preMs), allowWhileIdle: true }
              });
            }
          }
        }
      }
      // تذكير الثلث الأخير (اختياري، مطفأ افتراضيًا): معرّف اليوم +9
      if (S.n.nightThird) {
        for (let dOff = 0; dOff < 14; dOff++) {
          const mg = calculateForOffset(dOff).find(function (x) { return x.name === 'المغرب'; });
          const fj = calculateForOffset(dOff + 1).find(function (x) { return x.name === 'الفجر'; });
          if (!mg || !fj) continue;
          const thirdMs = mg.date.getTime() + (fj.date.getTime() - mg.date.getTime()) * 2 / 3;
          if (thirdMs > nowMs + 5000) {
            items.push({
              id: 1000 + dOff * 10 + 9,
              title: 'بدأ الثلث الأخير من الليل',
              body: 'وقت قيام ودعاء — الفجر الساعة ' + N(fj.time) + ' – ' + loc.name,
              channelId: 'noor-prayer-alert',
              extra: { noorNightThird: 1 },
              schedule: { at: new Date(thirdMs), allowWhileIdle: true }
            });
          }
        }
      }

      // تنبيهات رمضان الاختيارية (سحور قبل الفجر / تراويح بعد العشاء
      // بـ20 دقيقة): محلية، بلا صوت أذان، ومعرّفات مستقلة 2000+.
      const ramadanReminders = S.seasons && S.seasons.reminders ? S.seasons.reminders : null;
      if (ramadanReminders && (ramadanReminders.suhoor || ramadanReminders.taraweeh)) {
        const suhoorMins = [15, 30, 45, 60].indexOf(Number(ramadanReminders.suhoorMins)) !== -1
          ? Number(ramadanReminders.suhoorMins) : 30;
        for (let dOff = 0; dOff < 14; dOff++) {
          const dayTimes2 = calculateForOffset(dOff);
          const fj2 = dayTimes2.find(function (x) { return x.name === 'الفجر'; });
          const is2 = dayTimes2.find(function (x) { return x.name === 'العشاء'; });
          if (ramadanReminders.suhoor && fj2) {
            const atMs = fj2.date.getTime() - suhoorMins * 60000;
            if (atMs > nowMs + 5000) {
              items.push({
                id: 2000 + dOff * 2,
                title: 'وقت السحور',
                body: 'بقي ' + N(suhoorMins) + ' دقيقة على الفجر (' + N(fj2.time) + ') – ' + loc.name,
                channelId: 'noor-prayer-alert',
                extra: { noorSuhoor: 1 },
                schedule: { at: new Date(atMs), allowWhileIdle: true }
              });
            }
          }
          if (ramadanReminders.taraweeh && is2) {
            const atMs2 = is2.date.getTime() + 20 * 60000;
            if (atMs2 > nowMs + 5000) {
              items.push({
                id: 2000 + dOff * 2 + 1,
                title: 'التراويح بعد العشاء',
                body: 'العشاء ' + N(is2.time) + ' – ' + loc.name,
                channelId: 'noor-prayer-alert',
                extra: { noorTaraweeh: 1 },
                schedule: { at: new Date(atMs2), allowWhileIdle: true }
              });
            }
          }
        }
      }
      if (items.length) {
        await ln.schedule({ notifications: items });
      }
      const first = items.length ? items[0] : null;
      logScheduled(items.length,
        first && first.extra ? (first.extra.prayer || '') : '',
        first && first.schedule && first.schedule.at ? new Date(first.schedule.at).getTime() : 0);
    } catch (e) {}
  }

  async function notify(title, body) {
    const ln = getNativeNotif();
    if (ln) {
      try {
        await ln.schedule({
          notifications: [{
            id: 99,
            title: title,
            body: body,
            channelId: 'noor-prayer-alert',
            schedule: { at: new Date(Date.now() + 800) }
          }]
        });
        return;
      } catch (e) {}
    }
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body: body,
          icon: './assets/icon-192.png',
          tag: title + body,
          vibrate: [200, 100, 200]
        });
        return;
      }
    } catch (e) {}
    try { new Notification(title, { body: body, icon: './assets/icon-192.png' }); } catch (e) {}
  }

  /* ===== شاشة الأذان كاملة الشاشة =====
     تظهر عند دخول الوقت والتطبيق مفتوح، أو عند لمس إشعار الأذان
     (extra.noorAdhan)، أو فتح التطبيق خلال دقيقتين من دخول الوقت،
     أو المعاينة من الإعدادات. الصوت من الملفين المدمجين فقط
     (ترخيصهما غير موثّق — انظر صفحة المصادر؛ لم نجد بديلًا حرًا
     موثّقًا بمؤذن واحد نظيف فلم نضف صوتًا جديدًا).
     التلاوة الجارية تُوقف مؤقتًا وتُستأنف بعد الإغلاق (مسار A2 نفسه
     لخدمة المقدمة/تركيز الصوت). لا نبدأ خدمة مقدمة لصوت الأذان داخل
     التطبيق: إن أُغلق التطبيق فصوت الإشعار نفسه (قناة أندرويد) هو
     الذي يعمل، وشاشة الأذان تظهر عند لمسه. */
  let adhanScreenEl = null;
  let adhanShownKey = '';
  let adhanSnoozeTimer = null;
  let adhanReturnFocus = null;

  function adhanSoundLabel() {
    const S = window.NoorApp.S;
    return S.n && S.n.sound === 'adhan2' ? 'أذان الشيخ محمد رفعت' : 'أذان الحرم المكي';
  }

  function playAdhan() {
    const S = window.NoorApp.S;
    stopAdhanAudioOnly();
    const file = S.n && S.n.sound === 'adhan2' ? './audio/adhan2.mp3' : './audio/adhan1.mp3';
    try {
      adhanAudio = new Audio(file);
      adhanAudio.volume = S.n && S.n.vol !== undefined ? S.n.vol : 1;
      adhanAudio.addEventListener('ended', function () { closeAdhanScreen(true); });
      adhanAudio.play().catch(function () {
        window.NoorApp.toast('تعذّر تشغيل الأذان تلقائيًا — اسمح بالصوت ثم جرّب المعاينة.');
      });
    } catch (e) {}
  }

  function stopAdhanAudioOnly() {
    if (adhanAudio) {
      try {
        adhanAudio.pause();
        adhanAudio.currentTime = 0;
      } catch (e) {}
      adhanAudio = null;
    }
  }

  function closeAdhanScreen(resumeRecitation) {
    stopAdhanAudioOnly();
    if (adhanScreenEl) {
      adhanScreenEl.remove();
      adhanScreenEl = null;
    }
    document.removeEventListener('keydown', adhanKeyHandler, true);
    if (resumeRecitation !== false && window.NoorAudio && window.NoorAudio.resumeAfterAdhan) {
      window.NoorAudio.resumeAfterAdhan();
    }
    if (adhanReturnFocus && adhanReturnFocus.focus) {
      try { adhanReturnFocus.focus(); } catch (e) {}
    }
    adhanReturnFocus = null;
  }

  function adhanKeyHandler(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeAdhanScreen(true); }
  }

  function snoozeAdhan(minutes) {
    const mins = Math.max(1, Math.min(30, Number(minutes) || 5));
    const nameEl = adhanScreenEl ? adhanScreenEl.querySelector('.adhan-prayer-name') : null;
    const prayerName = nameEl ? nameEl.textContent : 'الصلاة';
    closeAdhanScreen(true);
    if (adhanSnoozeTimer) clearTimeout(adhanSnoozeTimer);
    // غفوة محلية: إشعار نظام بعد المدة + إعادة الشاشة إن بقي التطبيق مفتوحًا.
    const ln = getNativeNotif();
    if (ln && ln.schedule) {
      ln.schedule({
        notifications: [{
          id: 98,
          title: 'تذكير: ' + prayerName,
          body: 'مرّت ' + window.NoorApp.N(mins) + ' دقائق منذ الأذان — حيّ على الصلاة',
          channelId: 'noor-prayer-alert',
          extra: { noorAdhan: 1, prayer: prayerName, time: '' },
          schedule: { at: new Date(Date.now() + mins * 60000), allowWhileIdle: true }
        }]
      }).catch(function () {});
    }
    adhanSnoozeTimer = setTimeout(function () {
      adhanSnoozeTimer = null;
      notify('تذكير: ' + prayerName, 'حيّ على الصلاة');
      showAdhanScreen({ name: prayerName, time: '', preview: false, snoozed: true });
    }, mins * 60000);
    window.NoorApp.toast('سنذكّرك بعد ' + window.NoorApp.N(mins) + ' دقائق');
  }

  function showAdhanScreen(opts) {
    opts = opts || {};
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    const loc = getCoords();
    const prayerName = sanitizeLabel(opts.name || 'الصلاة', 30);
    const prayerTime = sanitizeLabel(opts.time || '', 20);
    // منع الازدواج: تنبيه الوقت + لمس الإشعار + فتح التطبيق قد تتزامن.
    const key = prayerName + ':' + (opts.preview ? 'preview' : new Date().toDateString() + ':' + new Date().getHours());
    if (!opts.preview && !opts.snoozed && adhanShownKey === key && adhanScreenEl) return;
    adhanShownKey = key;
    closeAdhanScreen(false);
    if (window.NoorAudio && window.NoorAudio.pauseForAdhan) window.NoorAudio.pauseForAdhan();
    adhanReturnFocus = document.activeElement;
    const el = document.createElement('div');
    el.className = 'adhan-screen';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'شاشة الأذان: ' + prayerName);
    el.innerHTML =
      '<div class="adhan-sky" aria-hidden="true"></div>' +
      '<div class="adhan-in">' +
        '<div class="adhan-kicker">' + (opts.preview ? 'معاينة شاشة الأذان' : 'حان الآن موعد') + '</div>' +
        '<div class="adhan-prayer-name">' + escHtml(prayerName) + '</div>' +
        (prayerTime ? '<div class="adhan-time"><bdi dir="ltr">' + N(prayerTime) + '</bdi></div>' : '') +
        '<div class="adhan-city">' + escHtml(loc.name) + '</div>' +
        '<div class="adhan-sound">' + escHtml(adhanSoundLabel()) + (S.n && S.n.adhan === false && !opts.preview ? ' · صوت الأذان موقوف في الإعدادات' : '') + '</div>' +
        '<div class="adhan-actions">' +
          '<button class="btn btn-gold adhan-stop" type="button">إيقاف الأذان</button>' +
          '<button class="btn btn-outline adhan-snooze" type="button" data-min="5">غفوة 5 دقائق</button>' +
          '<button class="btn btn-outline adhan-snooze" type="button" data-min="10">غفوة 10 دقائق</button>' +
        '</div>' +
        '<div class="adhan-note">تُستأنف تلاوتك بعد الإغلاق إن كانت تعمل. إن أغلقت التطبيق يعمل صوت إشعار النظام، ولمسه يفتح هذه الشاشة.</div>' +
      '</div>';
    document.body.appendChild(el);
    adhanScreenEl = el;
    document.addEventListener('keydown', adhanKeyHandler, true);
    el.querySelector('.adhan-stop').addEventListener('click', function () { closeAdhanScreen(true); });
    el.querySelectorAll('.adhan-snooze').forEach(function (b) {
      b.addEventListener('click', function () { snoozeAdhan(Number(b.dataset.min)); });
    });
    const stopBtn = el.querySelector('.adhan-stop');
    if (stopBtn) stopBtn.focus();
    if (navigator.vibrate && S.haptics !== false) { try { navigator.vibrate([200, 100, 200]); } catch (e) {} }
    if (opts.preview || !S.n || S.n.adhan !== false) playAdhan();
  }

  function previewAdhan() {
    if (!times.length) calculateToday();
    const info = getNextPrayerInfo();
    showAdhanScreen({
      name: info ? info.name : 'الظهر',
      time: info ? info.time : '',
      preview: true
    });
  }

  function stopAdhan() {
    closeAdhanScreen(true);
  }

  function checkNotifications(nowParts) {
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    if (!S.n || !S.n.on || !times.length) return;
    if (S.nf.d !== nowParts.dateStr) {
      S.nf = { d: nowParts.dateStr, k: [] };
      window.NoorApp.sv();
    }
    const loc = getCoords();
    for (let i = 0; i < times.length; i++) {
      const p = times[i];
      if (p.name === 'الشروق') continue;
      const mode = prayerMode(p.name);
      const triggers = [['n', p.sec]];
      if (S.n.pre) triggers.push(['p', p.sec - S.n.pre * 60]);
      for (let j = 0; j < triggers.length; j++) {
        const kind = triggers[j][0];
        const at = triggers[j][1];
        const id = kind + ':' + p.name;
        if (nowParts.sec >= at && nowParts.sec < at + 90 && S.nf.k.indexOf(id) === -1) {
          S.nf.k.push(id);
          window.NoorApp.sv();
          if (kind === 'n') {
            logFired(p.name, p.date.getTime(), 'app');
            if (mode !== 'silent') {
              notify('حان الآن موعد ' + p.name, p.name + ' (' + N(p.time) + ') – ' + loc.name);
              if (mode === 'adhan') showAdhanScreen({ name: p.name, time: p.time });
            }
          } else if (mode !== 'silent') {
            notify('بقي ' + N(S.n.pre) + ' دقيقة على ' + p.name, p.name + ' الساعة ' + N(p.time));
          }
        }
      }
    }
  }

  let lastTzOffset = null;
  function tick() {
    const off = new Date().getTimezoneOffset();
    if (lastTzOffset !== null && off !== lastTzOffset) {
      calculateToday();
      scheduleNativeNotifications();
    }
    lastTzOffset = off;
    const info = getNextPrayerInfo();
    if (!info) return;
    const cdEl = document.getElementById('prayer-countdown');
    const nmEl = document.getElementById('prayer-next-name');
    const homeEl = document.getElementById('home-next-prayer');
    const homeNpName = document.getElementById('home-np-name');
    const homeNpTime = document.getElementById('home-np-time');
    const homeNpCd = document.getElementById('home-np-cd');
    const N = window.NoorApp.N;
    const tmEl = document.getElementById('prayer-next-time');
    if (cdEl) cdEl.innerHTML = info.elapsed
      ? '<bdi>' + arDigits(info.elapsed.text) + '</bdi>'
      : 'باقي <bdi>' + info.countdownShort + '</bdi>';
    if (nmEl) nmEl.textContent = info.displayName || info.name;
    if (tmEl) tmEl.innerHTML = '<bdi dir="ltr">' + arDigits(info.time) + '</bdi>';
    if (homeEl) homeEl.textContent = 'الصلاة القادمة: ' + (info.displayName || info.name) + ' (' + arDigits(info.time) + ') · ' +
      (info.elapsed ? arDigits(info.elapsed.text) : 'باقي ' + info.countdownShort);
    if (homeNpName) homeNpName.textContent = info.displayName || info.name;
    if (homeNpTime) homeNpTime.innerHTML = '<bdi dir="ltr">' + arDigits(info.time) + '</bdi>';
    if (homeNpCd) homeNpCd.innerHTML = info.elapsed
      ? '<bdi>' + arDigits(info.elapsed.text) + '</bdi>'
      : 'باقي <bdi>' + info.countdownShort + '</bdi>';
    checkNotifications(info.nowParts);
  }

  // One-time migration (mAutoV 2): users who picked a Gulf city/GPS
  // before the coordinate boxes were fixed may still carry a stale
  // auto method (e.g. Egyptian for Dubai) because init only filled
  // S.m when it was empty. If the method was never chosen manually,
  // recompute it once from the stored city/coords on update. A manual
  // choice (mManual) is never touched.
  function migrateAutoMethod() {
    const S = window.NoorApp.S;
    if (S.mAutoV === 2) return false;
    if (!S.mManual) {
      const loc = getCoords();
      S.m = loc.countryCode
        ? getDefaultMethodForCountry(loc.countryCode)
        : inferMethodByCoords(loc.lat, loc.lng);
    }
    S.mAutoV = 2;
    window.NoorApp.sv();
    return true;
  }

  function init() {
    const S = window.NoorApp.S;
    const matched = findCity(S.city);
    S.city = matched.id;
    if (!S.n) S.n = { on: false, adhan: true, pre: 0, vol: 1, sound: 'adhan1' };
    if (!S.n.modes || typeof S.n.modes !== 'object' || Array.isArray(S.n.modes)) S.n.modes = {};
    if (!S.nf) S.nf = { d: '', k: [] };
    if (!S.m) S.m = getDefaultMethodForCountry(matched.countryCode);
    migrateAutoMethod();
    calculateToday();
    if (!timerStarted) {
      timerStarted = true;
      setInterval(tick, 1000);
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', function () {
          if (document.hidden) return;
          calculateToday();
          observePassedPrayers();
          // عودة للمقدمة: أعد الجدولة إن تغيّرت المنطقة الزمنية أو
          // مرّ أكثر من 12 ساعة على آخر جدولة (سفر/توقيت صيفي/يوم جديد).
          const log = readAdhanLog();
          if (log.tz !== deviceTzName() || Date.now() - log.scheduledAt > 12 * 3600000) {
            scheduleNativeNotifications();
          }
          refreshReliabilityUi();
        });
      }
    }
    tick();
    // تغيّر المنطقة الزمنية منذ آخر جدولة (سفر) => إعادة جدولة كاملة
    // بالمواقيت الجديدة؛ الجدولة عند الإقلاع نفسه يقوم بها نظام
    // أندرويد عبر مستقبِل إضافة الإشعارات (RECEIVE_BOOT_COMPLETED).
    scheduleNativeNotifications();
    bindNotificationTap();
    observePassedPrayers();
    maybeShowAdhanOnOpen();
  }

  let notifTapBound = false;
  function bindNotificationTap() {
    if (notifTapBound) return;
    const ln = getNativeNotif();
    if (!ln || !ln.addListener) return;
    notifTapBound = true;
    try {
      ln.addListener('localNotificationActionPerformed', function (ev) {
        const extra = ev && ev.notification && ev.notification.extra;
        if (extra && extra.noorAdhan) {
          logFired(extra.prayer || 'الصلاة', Date.now(), 'notification-tap');
          if (extra.mode !== 'notify' && prayerMode(extra.prayer) === 'adhan') {
            showAdhanScreen({ name: extra.prayer || 'الصلاة', time: extra.time || '' });
          }
        }
      });
      if (ln.addListener) {
        ln.addListener('localNotificationReceived', function (ev) {
          const extra = ev && ev.extra;
          if (extra && extra.noorAdhan) logFired(extra.prayer || 'الصلاة', Date.now(), 'notification-received');
        });
      }
    } catch (e) {}
  }

  // فتح التطبيق خلال دقيقتين بعد دخول الوقت (ولم تُعرض الشاشة لهذه
  // الصلاة اليوم) يعرض شاشة الأذان — بشرط تفعيل التنبيهات أصلًا.
  function maybeShowAdhanOnOpen() {
    try {
      const S = window.NoorApp.S;
      if (!S.n || !S.n.on || !times.length) return;
      const nowMs = Date.now();
      for (let i = 0; i < times.length; i++) {
        const p = times[i];
        if (p.name === 'الشروق') continue;
        const diff = nowMs - p.date.getTime();
        if (diff >= 0 && diff <= 120000 && prayerMode(p.name) === 'adhan') {
          const dayKey = 'noor_adhan_shown:' + new Date().toDateString() + ':' + p.name;
          let shown = false;
          try { shown = localStorage.getItem(dayKey) === '1'; } catch (e) {}
          if (!shown) {
            try { localStorage.setItem(dayKey, '1'); } catch (e) {}
            showAdhanScreen({ name: p.name, time: p.time });
          }
          return;
        }
      }
    } catch (e) {}
  }

  function selectCity(cityIdOrName) {
    const S = window.NoorApp.S;
    const c = findCity(cityIdOrName);
    gpsGen++;
    cityListOpen = false;
    S.city = c.id;
    S.useGps = false;
    S.mAutoV = 2;
    if (!S.mManual) S.m = getDefaultMethodForCountry(c.countryCode);
    if (!S.madhabManual) {
      S.madhab = (c.countryCode === 'PK' || c.countryCode === 'IN') ? 'hanafi' : 'shafi';
    }
    window.NoorApp.sv();
    calculateToday();
    scheduleNativeNotifications();
    renderPrayer();
  }

  function setManualMethod(methodId) {
    const S = window.NoorApp.S;
    if (methodId === 'auto') {
      S.mManual = false;
      const loc = getCoords();
      S.m = loc.countryCode ? getDefaultMethodForCountry(loc.countryCode) : inferMethodByCoords(loc.lat, loc.lng);
    } else {
      S.m = Number(methodId) || 5;
      S.mManual = true;
    }
    S.mAutoV = 2;
    window.NoorApp.sv();
    calculateToday();
    scheduleNativeNotifications();
    if (location.hash === '#prayer') renderPrayer();
  }

  function setMadhab(madhab) {
    const S = window.NoorApp.S;
    S.madhab = madhab === 'hanafi' ? 'hanafi' : 'shafi';
    S.madhabManual = true;
    window.NoorApp.sv();
    calculateToday();
    scheduleNativeNotifications();
    if (location.hash === '#prayer') renderPrayer();
  }

  // GPS coordinates leave the device for Nominatim ONLY with explicit
  // consent (settings toggle, default off, or this one-time prompt).
  // Declining keeps prayer times fully local with a generic label.
  function ensureReverseGeocodeConsent() {
    const S = window.NoorApp.S;
    if (S.geoNameConsent === true) return true;
    if (typeof window.confirm !== 'function') return false;
    const ok = window.confirm(
      'لجلب اسم مدينتك بالعربية سنرسل إحداثيات موقعك (GPS) إلى خدمة OpenStreetMap Nominatim (nominatim.openstreetmap.org).\n' +
      'موافقتك تُحفظ ويمكن إيقافها من الإعدادات. بدونها تعمل المواقيت بالإحداثيات نفسها محليًا ويظهر اسم عام للموقع.\n\nالسماح؟'
    );
    if (ok) {
      S.geoNameConsent = true;
      window.NoorApp.sv();
    }
    return ok;
  }

  function tryOnlineReverseGeocode(lat, lng, genToken) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (typeof fetch === 'undefined') return;
    if (!ensureReverseGeocodeConsent()) return;
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 3000) : null;
      fetch('https://nominatim.openstreetmap.org/reverse?format=json&lat=' + encodeURIComponent(Math.round(lat * 1000) / 1000) + '&lon=' + encodeURIComponent(Math.round(lng * 1000) / 1000) + '&accept-language=ar', {
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res || !res.ok) return null;
        return res.json();
      }).then(function (data) {
        if (genToken !== gpsGen) return;
        if (!data || !data.address) return;
        const addr = data.address;
        const cityNm = sanitizeLabel(addr.city || addr.town || addr.village || addr.state || '', 60);
        const countryNm = sanitizeLabel(addr.country || '', 60);
        const ccRaw = addr.country_code ? String(addr.country_code).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2) : '';
        const S = window.NoorApp.S;
        if (!S.useGps || !S.gps) return;
        if (cityNm) S.gps.name = cityNm;
        if (countryNm) S.gps.country = countryNm;
        if (ccRaw) {
          S.gps.countryCode = ccRaw;
          if (!S.mManual) S.m = getDefaultMethodForCountry(ccRaw);
        }
        window.NoorApp.sv();
        calculateToday();
        scheduleNativeNotifications();
        if (location.hash === '#prayer') renderPrayer();
      }).catch(function () {});
    } catch (e) {}
  }

  function useMyGps() {
    const S = window.NoorApp.S;
    const myGen = ++gpsGen;
    cityListOpen = false;
    if (!navigator.geolocation) return window.NoorApp.toast('الجهاز أو المتصفح لا يدعم تحديد الموقع');
    window.NoorApp.toast('جاري تحديد موقعك الحالي…');
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (myGen !== gpsGen) return;
        // تقريب ~100م: يكفي للمواقيت والقبلة واسم المدينة،
        // ولا يحفظ/يرسل إحداثيات دقيقة بلا حاجة.
        const lat = Math.round(pos.coords.latitude * 1000) / 1000;
        const lng = Math.round(pos.coords.longitude * 1000) / 1000;
        let localTz = 'Africa/Cairo';
        try {
          localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
        } catch (e) {}

        const nearest = findNearestCity(lat, lng);
        if (nearest.city && nearest.distKm < 60) {
          const nc = nearest.city;
          S.gps = {
            lat: lat,
            lng: lng,
            name: nc.name,
            country: nc.country,
            countryCode: nc.countryCode,
            tz: nc.tz,
            matchedId: nc.id
          };
          if (!S.mManual) S.m = getDefaultMethodForCountry(nc.countryCode);
          if (!S.madhabManual) {
            S.madhab = (nc.countryCode === 'PK' || nc.countryCode === 'IN') ? 'hanafi' : 'shafi';
          }
          S.useGps = true;
          window.NoorApp.sv();
          calculateToday();
          scheduleNativeNotifications();
          window.NoorApp.toast('تم تحديد موقعك: ' + nc.name + '، ' + nc.country);
          if (location.hash === '#prayer') renderPrayer();
        } else {
          S.gps = {
            lat: lat,
            lng: lng,
            name: 'موقعي الحالي (' + lat.toFixed(2) + '، ' + lng.toFixed(2) + ')',
            country: '',
            countryCode: '',
            tz: localTz
          };
          if (!S.mManual) S.m = inferMethodByCoords(lat, lng);
          S.useGps = true;
          window.NoorApp.sv();
          calculateToday();
          scheduleNativeNotifications();
          window.NoorApp.toast('تم ضبط المواقيت حسب إحداثيات موقعك الحالي');
          if (location.hash === '#prayer') renderPrayer();
          tryOnlineReverseGeocode(lat, lng, myGen);
        }
      },
      function (err) {
        if (err && err.code === 1) {
          window.NoorApp.toast('تم رفض إذن الموقع — اختر مدينتك يدويًا أو اسمح بالوصول للموقع');
        } else if (err && err.code === 2) {
          window.NoorApp.toast('تعذّر تحديد الموقع — تأكد من تشغيل خدمة GPS على الجهاز');
        } else {
          window.NoorApp.toast('انتهت مهلة تحديد الموقع — يمكنك اختيار مدينتك يدويًا');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  async function toggleNotifications() {
    const S = window.NoorApp.S;
    if (S.n.on) {
      S.n.on = false;
      window.NoorApp.sv();
      await scheduleNativeNotifications();
      if (location.hash === '#prayer') return renderPrayer();
      return refreshReliabilityUi();
    }
    const ln = getNativeNotif();
    if (ln) {
      try {
        const perm = await ln.requestPermissions();
        if (perm && perm.display !== 'granted') {
          return window.NoorApp.toast('لم يُمنح إذن الإشعارات');
        }
        S.n.on = true;
        window.NoorApp.sv();
        await scheduleNativeNotifications();
        window.NoorApp.toast('تم تفعيل تنبيهات الصلاة والأذان');
        if (location.hash === '#prayer') return renderPrayer();
        return refreshReliabilityUi();
      } catch (e) {
        return window.NoorApp.toast('تعذّر تفعيل الإشعارات');
      }
    }
    if (typeof Notification === 'undefined') return window.NoorApp.toast('المتصفح لا يدعم الإشعارات');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return window.NoorApp.toast('لم يُمنح إذن الإشعارات');
      S.n.on = true;
      window.NoorApp.sv();
      window.NoorApp.toast('تم تفعيل تنبيهات الصلاة');
      if (location.hash === '#prayer') renderPrayer(); else refreshReliabilityUi();
    } catch (e) {
      window.NoorApp.toast('تعذّر تفعيل الإشعارات في هذا المتصفح');
    }
  }

  // «اختبر الأذان»: على أندرويد إشعار مجدول بعد 5 ثوانٍ بقناة الأذان
  // نفسها (اقفل الشاشة للتجربة الحقيقية)، وعلى الويب إشعار فوري +
  // معاينة شاشة الأذان بصوتها.
  async function testAdhan() {
    const log = readAdhanLog();
    log.lastTestAt = Date.now();
    writeAdhanLog(log);
    const ln = getNativeNotif();
    if (ln) {
      try {
        await ensureChannels(ln);
        const S = window.NoorApp.S;
        await ln.schedule({
          notifications: [{
            id: 98,
            title: 'اختبار الأذان — نور الإسلام',
            body: 'إن وصلك هذا بصوت الأذان والشاشة مقفلة فالتنبيهات تعمل كما ينبغي',
            channelId: adhanChannelId(),
            sound: S.n && S.n.adhan !== false ? (S.n.sound === 'adhan2' ? 'adhan2.mp3' : 'adhan1.mp3') : undefined,
            extra: { noorTest: 1 },
            schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }
          }]
        });
        window.NoorApp.toast('سيصلك إشعار الاختبار بعد 5 ثوانٍ — اقفل الشاشة الآن للتجربة', 4500);
        refreshReliabilityUi();
        return;
      } catch (e) {}
    }
    notify('اختبار تنبيه الصلاة', 'هكذا يظهر إشعار مواقيت الصلاة في نور الإسلام');
    previewAdhan();
    refreshReliabilityUi();
  }

  function testAlert() { testAdhan(); }

  // تبسيط عربي محلي — يشتغل حتى لو NoorSearch مش متحمّل
  function normAr(x) {
    if (window.NoorSearch && window.NoorSearch.normalizeArabic) {
      return window.NoorSearch.normalizeArabic(String(x || '').toLowerCase());
    }
    return String(x || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي');
  }

  function buildCityOptionsHtml(filterText) {
    const S = window.NoorApp.S;
    const q = String(filterText || '').trim().toLowerCase();
    const normQ = normAr(q);
    let html = '';

    for (let g = 0; g < CITY_GROUPS.length; g++) {
      const gid = CITY_GROUPS[g][0];
      const glabel = CITY_GROUPS[g][1];
      const opts = [];
      for (let i = 0; i < CITIES.length; i++) {
        const c = CITIES[i];
        if (c.group !== gid) continue;
        if (q) {
          const hayAr = normAr(c.name + ' ' + c.country + ' ' + c.nameEn);
          const hayEn = (c.nameEn + ' ' + c.countryCode + ' ' + c.id).toLowerCase();
          if (hayAr.indexOf(normQ) === -1 && hayEn.indexOf(q) === -1) continue;
        }
        const label = gid === 'eg' ? c.name : (c.name + ' — ' + c.country);
        const sel = !S.useGps && S.city === c.id ? ' selected' : '';
        opts.push('<option value="' + c.id + '"' + sel + '>' + label + '</option>');
      }
      if (opts.length) {
        html += '<optgroup label="' + glabel + '">' + opts.join('') + '</optgroup>';
      }
    }
    return html || '<option value="">لا توجد مدينة مطابقة</option>';
  }

  function cityMatches(c, q, normQ) {
    if (!q) return true;
    const hayAr = normAr(c.name + ' ' + c.country + ' ' + c.nameEn);
    const hayEn = (c.nameEn + ' ' + c.countryCode + ' ' + c.id).toLowerCase();
    return hayAr.indexOf(normQ) !== -1 || hayEn.indexOf(q) !== -1;
  }

  function cityRowHtml(c, gid, isSel) {
    const bg = isSel ? 'background:rgba(22,101,52,.10);' : '';
    const sub = (gid === 'eg' ? '' : c.country);
    const nameHtml = isSel
      ? '<span style="color:#8a6a22;font-weight:700">' + c.name + ' ✓</span>'
      : '<span>' + c.name + '</span>';
    return '<button type="button" data-id="' + c.id + '" onclick="NoorPrayer.selectCity(this.getAttribute(\'data-id\'))"' +
      ' style="display:flex;width:100%;align-items:center;justify-content:space-between;gap:10px;' + bg +
      'padding:11px 13px;border:0;border-bottom:1px solid rgba(0,0,0,.06);background-color:transparent;' +
      'font:inherit;color:inherit;text-align:start;cursor:pointer">' +
      nameHtml +
      '<span style="opacity:.55;font-size:12px;white-space:nowrap">' + sub + '</span>' +
      '</button>';
  }

  function buildCityListHtml(filterText) {
    const S = window.NoorApp.S;
    const q = String(filterText || '').trim().toLowerCase();
    const normQ = normAr(q);
    const LIMIT = 500;
    let html = '';
    let shown = 0;
    for (let g = 0; g < CITY_GROUPS.length && shown < LIMIT; g++) {
      const gid = CITY_GROUPS[g][0];
      let rows = '';
      for (let i = 0; i < CITIES.length && shown < LIMIT; i++) {
        const c = CITIES[i];
        if (c.group !== gid) continue;
        if (!cityMatches(c, q, normQ)) continue;
        rows += cityRowHtml(c, gid, !S.useGps && S.city === c.id);
        shown++;
      }
      if (rows) {
        html += '<div style="padding:7px 13px;font-size:12px;opacity:.6;background:rgba(0,0,0,.03)">' + CITY_GROUPS[g][1] + '</div>' + rows;
      }
    }
    return html || '<div style="padding:16px;text-align:center;opacity:.6">لا توجد مدينة مطابقة</div>';
  }

  function cityCountText(filterText) {
    const q = String(filterText || '').trim().toLowerCase();
    const normQ = normAr(q);
    let n = 0;
    for (let i = 0; i < CITIES.length; i++) {
      if (cityMatches(CITIES[i], q, normQ)) n++;
    }
    return arDigits(n) + (q ? ' نتيجة' : ' مدينة');
  }

  function toggleCityList(force) {
    cityListOpen = (typeof force === 'boolean') ? force : !cityListOpen;
    const panel = document.getElementById('prayer-city-panel');
    const chev = document.getElementById('prayer-city-chev');
    if (panel) panel.style.display = cityListOpen ? 'block' : 'none';
    if (chev) chev.textContent = cityListOpen ? '▲' : '▼';
    if (cityListOpen) {
      cityFilterQuery = '';
      const q = document.getElementById('prayer-city-q');
      if (q) { q.value = ''; }
      filterCityList('');
      if (q) { try { q.focus(); } catch (e) {} }
    }
  }

  function filterCityList(q) {
    cityFilterQuery = q || '';
    const box = document.getElementById('prayer-city-list');
    if (box) box.innerHTML = buildCityListHtml(cityFilterQuery);
    const cnt = document.getElementById('prayer-city-count');
    if (cnt) cnt.textContent = cityCountText(cityFilterQuery);
    const sel = document.getElementById('prayer-city-select');
    if (sel) sel.innerHTML = buildCityOptionsHtml(cityFilterQuery);
  }


  const PRAYER_ICON_PATHS = {
    'الفجر': 'M13.2,3.4 a8.2,8.2 0 1,0 6.6,13.1 a6.6,6.6 0 1,1 -6.6,-13.1 z M17.6,3.2 l0.9,2.1 2.1,0.9 -2.1,0.9 -0.9,2.1 -0.9,-2.1 -2.1,-0.9 2.1,-0.9 z',
    'الشروق': 'M12,9 a3.6,3.6 0 1,0 0,7.2 a3.6,3.6 0 1,0 0,-7.2 z M11.3,3.6 h1.4 v2.4 h-1.4 z M3.4,10.6 l1,-1 1.7,1.7 -1,1 z M18.9,10.6 l1,1 -1.7,1.7 -1,-1 z M2.4,17.6 h19.2 v1.4 h-19.2 z',
    'الظهر': 'M12,8 a4,4 0 1,0 0,8 a4,4 0 1,0 0,-8 z M11.3,1.2 h1.4 v2.6 h-1.4 z M11.3,20.2 h1.4 v2.6 h-1.4 z M1.2,11.3 h2.6 v1.4 h-2.6 z M20.2,11.3 h2.6 v1.4 h-2.6 z',
    'العصر': 'M12,8 a4,4 0 1,0 0,8 a4,4 0 1,0 0,-8 z M11.3,1.2 h1.4 v2.6 h-1.4 z M11.3,20.2 h1.4 v2.6 h-1.4 z M1.2,11.3 h2.6 v1.4 h-2.6 z M20.2,11.3 h2.6 v1.4 h-2.6 z',
    'المغرب': 'M12,7.4 a3.6,3.6 0 1,0 0,7.2 a3.6,3.6 0 1,0 0,-7.2 z M11.3,2.4 h1.4 v2.4 h-1.4 z M3.4,8.6 l1,-1 1.7,1.7 -1,1 z M18.9,8.6 l1,1 -1.7,1.7 -1,-1 z M2.4,16.2 h19.2 v1.4 h-19.2 z M12,20.8 l2.6,-3 h-5.2 z',
    'العشاء': 'M12,3.2 a8.8,8.8 0 1,0 0,17.6 a8.8,8.8 0 1,0 0,-17.6 z'
  };


  const KAABA_SVG = '<svg class="ph-sil" viewBox="0 0 400 96" preserveAspectRatio="none">' +
    '<g fill="var(--sback)">' +
    '<rect x="0" y="84" width="400" height="12"/>' +
    '<path d="M0,96 L0,84 A12.5,12.5 0 0 1 25,84 L25,96 Z M25,96 L25,84 A12.5,12.5 0 0 1 50,84 L50,96 Z M50,96 L50,84 A12.5,12.5 0 0 1 75,84 L75,96 Z M75,96 L75,84 A12.5,12.5 0 0 1 100,84 L100,96 Z M100,96 L100,84 A12.5,12.5 0 0 1 125,84 L125,96 Z M125,96 L125,84 A12.5,12.5 0 0 1 150,84 L150,96 Z M250,96 L250,84 A12.5,12.5 0 0 1 275,84 L275,96 Z M275,96 L275,84 A12.5,12.5 0 0 1 300,84 L300,96 Z M300,96 L300,84 A12.5,12.5 0 0 1 325,84 L325,96 Z M325,96 L325,84 A12.5,12.5 0 0 1 350,84 L350,96 Z M350,96 L350,84 A12.5,12.5 0 0 1 375,84 L375,96 Z M375,96 L375,84 A12.5,12.5 0 0 1 400,84 L400,96 Z"/>' +
    '<rect x="52" y="36" width="7" height="60"/><rect x="47" y="61" width="17" height="4"/><path d="M55.5,20 L62,36 L49,36 Z"/>' +
    '<rect x="341" y="36" width="7" height="60"/><rect x="336" y="61" width="17" height="4"/><path d="M344.5,20 L351,36 L338,36 Z"/>' +
    '<rect x="104" y="48" width="7" height="48"/><rect x="99" y="66" width="17" height="4"/><path d="M107.5,34 L114,48 L101,48 Z"/>' +
    '<rect x="289" y="48" width="7" height="48"/><rect x="284" y="66" width="17" height="4"/><path d="M292.5,34 L299,48 L286,48 Z"/>' +
    '</g>' +
    '<g fill="var(--sfront)"><rect x="170" y="42" width="60" height="54"/><rect x="166" y="38" width="68" height="5"/><rect x="0" y="93" width="400" height="3"/></g>' +
    '<g fill="#f4d97a"><rect x="170" y="66" width="60" height="2.4" opacity=".6"/><rect x="205" y="80" width="9" height="16" opacity=".32"/></g></svg>';

  const SKY_STARS = '<i style="left:62%;top:30%;width:1.5px;height:1.5px"></i><i style="left:30%;top:18%;width:2px;height:2px"></i>' +
    '<i style="left:74%;top:44%;width:2px;height:2px"></i><i style="left:84%;top:8%;width:2px;height:2px"></i>' +
    '<i style="left:16%;top:12%;width:1.2px;height:1.2px"></i><i style="left:88%;top:20%;width:1.5px;height:1.5px"></i>' +
    '<i style="left:48%;top:9%;width:1.5px;height:1.5px"></i><i style="left:22%;top:38%;width:1.2px;height:1.2px"></i>';

  const SKY_MAP = { 'الفجر': 'fajr', 'الشروق': 'sunrise', 'الظهر': 'day', 'العصر': 'asr', 'المغرب': 'maghrib', 'العشاء': 'isha' };

  function skyState() {
    const nowMs = Date.now();
    let cur = 'العشاء';
    for (let i = 0; i < times.length; i++) {
      if (times[i].date.getTime() <= nowMs) cur = times[i].name;
    }
    return SKY_MAP[cur] || 'isha';
  }

  function skyIsNight() {
    const s = skyState();
    return s === 'fajr' || s === 'maghrib' || s === 'isha';
  }

  function prayerIcon(name) {
    const d = PRAYER_ICON_PATHS[name];
    if (!d) return '';
    return '<svg class="ic" viewBox="0 0 24 24" fill="#46695A"><path d="' + d + '"/></svg>';
  }

  function nightBounds(nowMs) {
    const t = calculateForOffset(0);
    if (!t.length) return null;
    const curMs = typeof nowMs === 'number' ? nowMs : Date.now();
    const todayFajr = t[0];
    let maghribDay, fajrDay;
    if (todayFajr && curMs < todayFajr.date.getTime()) {
      maghribDay = calculateForOffset(-1);
      fajrDay = t;
    } else {
      maghribDay = t;
      fajrDay = calculateForOffset(1);
    }
    if (!maghribDay.length || !fajrDay.length) return null;
    let m = null, f = null;
    for (let i = 0; i < maghribDay.length; i++) if (maghribDay[i].name === 'المغرب') m = maghribDay[i];
    for (let i = 0; i < fajrDay.length; i++) if (fajrDay[i].name === 'الفجر') f = fajrDay[i];
    if (!m || !f) return null;
    const a = m.date.getTime(), b = f.date.getTime();
    return { mid: new Date(a + (b - a) / 2), third: new Date(a + (b - a) * 2 / 3) };
  }

  function hijriFull(d) {
    try {
      const fmt = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura-nu-latn', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        timeZone: getTz()
      });
      // Some devices silently substitute another calendar; never
      // present that as Umm al-Qura.
      if (fmt.resolvedOptions().calendar !== 'islamic-umalqura') return '';
      return arDigits(fmt.format(d));
    } catch (e) { return ''; }
  }

  function gregFull(d) {
    try {
      return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
        day: 'numeric', month: 'long', year: 'numeric', timeZone: getTz()
      }).format(d);
    } catch (e) { return ''; }
  }

  function normAsciiDigits(str) {
    return String(str || '').replace(/[٠-٩]/g, function (c) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c));
    });
  }

  const HIJRI_MONTHS_AR = [
    '', 'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر',
    'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان',
    'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  function getHijriNumericParts(d) {
    const dt = d || new Date();
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric', month: 'numeric', year: 'numeric',
        // The Hijri day follows the selected city, not the device zone.
        timeZone: getTz()
      });
      if (fmt.resolvedOptions().calendar !== 'islamic-umalqura') return null;
      const parts = fmt.formatToParts(dt);
      let day = 0, month = 0, year = 0;
      for (let j = 0; j < parts.length; j++) {
        if (parts[j].type === 'day') day = Number(normAsciiDigits(parts[j].value));
        else if (parts[j].type === 'month') month = Number(normAsciiDigits(parts[j].value));
        else if (parts[j].type === 'year') year = Number(normAsciiDigits(parts[j].value));
      }
      if (month >= 1 && month <= 12 && day >= 1 && day <= 30 && year > 0) {
        return { day: day, month: month, year: year, monthName: HIJRI_MONTHS_AR[month] || '' };
      }
    } catch (e) {}
    return null;
  }

  function getHijriOccasionInfo(d) {
    const p = getHijriNumericParts(d);
    if (!p) return null;
    const N = window.NoorApp && window.NoorApp.N ? window.NoorApp.N : String;
    let whiteDaysText = '';
    if (p.month === 12 && p.day === 13) {
      whiteDaysText = '١٣ ذو الحجة: آخر أيام التشريق (يُنهى عن صيامه)';
    } else if (p.day >= 13 && p.day <= 15) {
      whiteDaysText = 'اليوم من الأيام البيض (' + N(p.day) + ' ' + p.monthName + ') — سُنّة الصيام';
    } else if (p.day < 13) {
      const diff = 13 - p.day;
      whiteDaysText = diff === 1
        ? 'غدًا تبدأ الأيام البيض (١٣–١٥ ' + p.monthName + ')'
        : 'بقي ' + N(diff) + ' أيام على الأيام البيض (١٣–١٥ ' + p.monthName + ')';
    } else {
      const nextMonth = p.month === 12 ? HIJRI_MONTHS_AR[1] : HIJRI_MONTHS_AR[p.month + 1];
      whiteDaysText = 'الأيام البيض القادمة: ١٣–١٥ ' + nextMonth;
    }

    let occasionTitle = '';
    let occasionNote = '';
    if (p.month === 1 && (p.day === 9 || p.day === 10)) {
      occasionTitle = p.day === 10 ? 'يوم عاشوراء' : 'يوم تاسوعاء (غدًا عاشوراء)';
      occasionNote = 'يُستحب صيامه؛ وصيام عاشوراء يكفّر السنة الماضية.';
    } else if (p.month === 8) {
      occasionTitle = 'شهر شعبان المبارك';
      occasionNote = 'كان النبي <span class="salla">ﷺ</span> يكثر الصيام في شعبان استعدادًا لرمضان.';
    } else if (p.month === 9 && p.day <= 20) {
      occasionTitle = 'شهر رمضان المبارك';
      occasionNote = 'اغتنم أيامه بالصيام وتلاوة القرآن والذكر.';
    } else if (p.month === 9 && p.day >= 21) {
      occasionTitle = 'العشر الأواخر من رمضان';
      occasionNote = 'تُتحرّى فيها ليلة القدر بالقيام والدعاء.';
    } else if (p.month === 10 && p.day === 1) {
      occasionTitle = 'عيد الفطر المبارك';
      occasionNote = 'تقبّل الله طاعاتكم — يحرم صيام يوم العيد.';
    } else if (p.month === 10 && p.day >= 2 && p.day <= 10) {
      occasionTitle = 'ستّ من شوال';
      occasionNote = 'من صام رمضان ثم أتبعه ستًّا من شوال كان كصيام الدهر.';
    } else if (p.month === 12 && p.day <= 8) {
      occasionTitle = 'العشر الأوائل من ذي الحجة';
      occasionNote = 'أحب الأيام إلى الله العمل الصالح فيها — أكثِر من التكبير والذكر.';
    } else if (p.month === 12 && p.day === 9) {
      occasionTitle = 'يوم عرفة';
      occasionNote = 'صيامه لغير الحاج يكفّر السنة الماضية والباقية — أكثِر من الدعاء.';
    } else if (p.month === 12 && p.day === 10) {
      occasionTitle = 'عيد الأضحى المبارك';
      occasionNote = 'يوم النحر — أيام عيد وذكر وتكبير، يحرم صيامه.';
    } else if (p.month === 12 && p.day >= 11 && p.day <= 13) {
      occasionTitle = 'أيام التشريق';
      occasionNote = 'أيام أكل وشرب وذكر الله، ويُنهى عن صيامها.';
    }

    return {
      day: p.day,
      month: p.month,
      year: p.year,
      monthName: p.monthName,
      whiteDaysText: whiteDaysText,
      occasionTitle: occasionTitle,
      occasionNote: occasionNote
    };
  }

  function openMosqueSearch(lat, lng, label) {
    const q = encodeURIComponent('مسجد');
    const isMobile = (typeof window !== 'undefined' && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) ||
      (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''));
    if (window.NoorApp && window.NoorApp.toast) window.NoorApp.toast(label);
    if (isMobile) {
      window.location.href = 'geo:' + lat.toFixed(4) + ',' + lng.toFixed(4) + '?q=' + q;
    } else {
      const url = 'https://www.openstreetmap.org/search?query=' + q + '#map=15/' + lat.toFixed(4) + '/' + lng.toFixed(4);
      const win = window.open(url, '_blank', 'noopener');
      if (!win) window.location.href = url;
    }
  }

  // Coordinates are disclosed BEFORE anything opens: stored GPS when the
  // user already chose automatic location, a fresh GPS fix when they
  // permit it now, otherwise the selected city's coordinates — labelled
  // as city coordinates, never passed off as the user's position.
  function openNearestMosque() {
    const loc = getCoords();
    const dest = 'تطبيق الخرائط على جهازك أو موقع openstreetmap.org';
    if (loc.isGps) {
      if (typeof window.confirm !== 'function' || !window.confirm(
        'فتح بحث «أقرب مسجد» حول موقعك الحالي؟\n' +
        'ستُرسل إحداثيات موقعك (GPS) إلى ' + dest + ' لعرض النتائج حولك.'
      )) return;
      openMosqueSearch(loc.lat, loc.lng, 'بحث حول موقعك الحالي (GPS)');
      return;
    }
    if (typeof window.confirm !== 'function' || !window.confirm(
      'فتح بحث «أقرب مسجد»؟\n' +
      'سنطلب إذن الموقع: إن وافقت تُرسل إحداثيات موقعك الحالي (GPS) إلى ' + dest + ' ولا تُحفظ في التطبيق. ' +
      'إن رفضت أو تعذّر التحديد، تُرسل بدلًا منها إحداثيات مدينتك المختارة (' + loc.name + ') — وهي ليست موقعك الفعلي.'
    )) return;
    const cityFallback = function () {
      openMosqueSearch(loc.lat, loc.lng, 'بحث حول إحداثيات مدينة ' + loc.name + ' المختارة (ليست موقعك)');
    };
    if (!navigator.geolocation) return cityFallback();
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        openMosqueSearch(pos.coords.latitude, pos.coords.longitude, 'بحث حول موقعك الحالي (GPS)');
      },
      function () { cityFallback(); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }

  function renderPrayer() {
    const app = document.getElementById('app');
    const S = window.NoorApp.S;
    const N = window.NoorApp.N;
    calculateToday();
    const info = getNextPrayerInfo();
    const loc = getCoords();
    const methodLabel = getMethodLabel(S.m || 5);
    const qDeg = (typeof window.adhan !== 'undefined')
      ? Math.round(window.adhan.Qibla(new window.adhan.Coordinates(loc.lat, loc.lng)))
      : null;
    const nowMs = Date.now();
    let actName = '';
    for (let i = 0; i < times.length; i++) {
      if (times[i].name !== 'الشروق' && times[i].date.getTime() > nowMs) { actName = times[i].name; break; }
    }
    const tableHtml = '<div class="ph-table">' +
      times.map(function (p) {
        return '<div class="ph-row' + (p.name === actName ? ' act' : '') + '">' + prayerIcon(p.name) +
          '<b>' + p.name + '</b><span class="tm"><bdi dir="ltr">' + N(p.time) + '</bdi></span></div>';
      }).join('') + '</div>';
    const nb = nightBounds();
    const nightHtml = nb
      ? '<div class="card"><div style="font-weight:700;margin-bottom:6px">' + window.NoorApp.icon('moon', 18) + ' قيام الليل (حساب محلي)</div>' +
        '<div class="ph-night" style="margin:0"><div><span>منتصف الليل</span><b><bdi dir="ltr">' + N(getParts(nb.mid, getTz()).time12) + '</bdi></b></div>' +
        '<div><span>الثلث الأخير</span><b><bdi dir="ltr">' + N(getParts(nb.third, getTz()).time12) + '</bdi></b></div></div></div>'
      : '';
    const hijOcc = getHijriOccasionInfo(new Date());
    const hijOccHtml = hijOcc
      ? '<div class="card hijri-occ-card">' +
          '<div class="hijri-occ-head"><b>' + window.NoorApp.icon('sparkles', 18) + ' المناسبات الهجرية والأيام البيض</b>' +
          '<span class="hijri-occ-badge">' + N(hijOcc.day) + ' ' + hijOcc.monthName + ' ' + N(hijOcc.year) + ' هـ</span></div>' +
          '<div style="margin-top:8px;font-weight:600">' + hijOcc.whiteDaysText + '</div>' +
          (hijOcc.occasionTitle
            ? '<div class="mut" style="margin-top:6px"><b>' + hijOcc.occasionTitle + ':</b> ' + hijOcc.occasionNote + '</div>'
            : '') +
          '<div class="mut" style="margin-top:6px;font-size:0.82rem">محسوب بتقويم أم القرى حسب المنطقة الزمنية لمدينتك المختارة، وقد يختلف ± يوم عن رؤية دار الإفتاء المصرية؛ للصيام والعيد اعتمد إعلان دار الإفتاء.</div>' +
        '</div>'
      : '<div class="card hijri-occ-card">' +
          '<div class="hijri-occ-head"><b>' + window.NoorApp.icon('sparkles', 18) + ' المناسبات الهجرية والأيام البيض</b></div>' +
          '<div class="mut" style="margin-top:6px">غير متاحة على هذا الجهاز/المتصفح لأنه لا يدعم تقويم أم القرى (islamic-umalqura)، فأخفيناها بدل عرض تاريخ بتقويم آخر.</div>' +
        '</div>';

    app.innerHTML =
      '<h1 class="page-title">مواقيت الصلاة والقبلة</h1>' +
      '<div class="ph" data-sky="' + skyState() + '" data-night="' + (skyIsNight() ? '1' : '0') + '">' +
        '<div class="ph-sky"></div>' +
        '<div class="ph-stars">' + SKY_STARS + '</div>' +
        '<div class="ph-moon"></div>' +
        '<div class="ph-in">' +
          '<div class="ph-top">' +
            '<div><div class="ph-city">' + escHtml(loc.name) + '</div>' +
              '<div class="ph-hij"><bdi>' + hijriFull(new Date()) + '</bdi></div></div>' +
            '<div class="ph-qib"><div class="ph-compass"><div class="ph-needle" style="transform:rotate(' + (qDeg === null ? 0 : qDeg) + 'deg)"></div></div>' +
              '<div class="ph-deg">القبلة ' + (qDeg === null ? '—' : '<bdi dir="ltr">' + arDigits(String(qDeg)) + '°</bdi>') + '</div></div>' +
          '</div>' +
          '<div class="ph-mid">' +
            '<div><div class="ph-lbl">الصلاة القادمة</div>' +
              '<div class="ph-nm" id="prayer-next-name">' + (info ? (info.displayName || info.name) : '—') + '</div>' +
              '<div class="ph-pill"><span id="prayer-countdown">' + (info ? (info.elapsed ? '<bdi>' + arDigits(info.elapsed.text) + '</bdi>' : 'باقي <bdi>' + info.countdownShort + '</bdi>') : '—') + '</span></div></div>' +
            '<div class="ph-time" id="prayer-next-time"><bdi dir="ltr">' + (info ? arDigits(info.time) : '—') + '</bdi></div>' +
          '</div>' +
        '</div>' +
        KAABA_SVG +
      '</div>' +
      tableHtml +
      '<div class="card prayer-notif-card">' +
        '<b>' + window.NoorApp.icon('bell', 18) + ' التنبيهات والأذان</b>' +
        '<div class="actions-row">' +
          '<button class="btn ' + (S.n.on ? 'btn-gold' : '') + '" type="button" aria-pressed="' + Boolean(S.n.on) + '" onclick="NoorPrayer.toggleNotifications()">' + (S.n.on ? 'التنبيهات مفعّلة — إيقاف' : 'تفعيل التنبيهات') + '</button>' +
          '<button class="btn btn-outline" type="button" aria-pressed="' + Boolean(S.n.adhan) + '" onclick="NoorApp.S.n.adhan=!NoorApp.S.n.adhan;NoorApp.sv();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">صوت الأذان: ' + (S.n.adhan ? 'مفعّل' : 'موقوف') + '</button>' +
        '</div>' +
      '</div>' +
      '<details class="card calm-disclosure prayer-details"><summary>قيام الليل والمناسبات</summary><div class="disclosure-body">' +
      (nightHtml) + (hijOccHtml) +
      '</div></details>' +
      '<details class="card calm-disclosure prayer-details"><summary>إعدادات وتفاصيل — المدينة وطريقة الحساب</summary><div class="disclosure-body">' +
      '<div class="card">' +
        '<div class="row" style="margin-bottom:0">' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.toggleCityList()" aria-expanded="' + (cityListOpen ? 'true' : 'false') + '" style="flex:1;min-width:190px;justify-content:space-between">' +
            '<span>' + window.NoorApp.icon('mapPin', 18) + ' تغيير المدينة</span>' +
            '<span class="mut" style="white-space:nowrap">' + escHtml(loc.name) + ' <span id="prayer-city-chev">' + (cityListOpen ? '▲' : '▼') + '</span></span>' +
          '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.useMyGps()">' + window.NoorApp.icon('mapPin', 18) + ' تحديد موقعي تلقائيًا (GPS)</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.openNearestMosque()">' + window.NoorApp.icon('compass', 18) + ' أقرب مسجد</button>' +
        '</div>' +
        '<div id="prayer-city-panel" style="display:' + (cityListOpen ? 'block' : 'none') + ';margin-top:10px">' +
          '<input id="prayer-city-q" type="search" value="' + (window.NoorSearch ? window.NoorSearch.escapeHtml(cityFilterQuery) : cityFilterQuery) + '" placeholder="ابحث عن مدينة أو دولة (عربي / English)…" aria-label="البحث عن مدينة" style="width:100%" oninput="NoorPrayer.filterCityList(this.value)">' +
          '<div id="prayer-city-count" class="mut" style="margin:8px 0 6px">' + cityCountText(cityFilterQuery) + '</div>' +
          '<div id="prayer-city-list" style="max-height:300px;overflow:auto;border:1px solid rgba(0,0,0,.09);border-radius:14px">' +
            buildCityListHtml(cityFilterQuery) +
          '</div>' +
        '</div>' +
        '<div class="row" style="margin-top:8px">' +
          '<select aria-label="طريقة الحساب" onchange="NoorPrayer.setManualMethod(this.value)">' +
            '<option value="auto" ' + (!S.mManual ? 'selected' : '') + '>تلقائي حسب الدولة (' + escHtml(methodLabel) + ')</option>' +
            METHODS.map(function (m) {
              return '<option value="' + m[0] + '" ' + (S.mManual && Number(S.m || 5) === m[0] ? 'selected' : '') + '>' + m[1] + '</option>';
            }).join('') +
          '</select>' +
          '<select aria-label="مذهب العصر" onchange="NoorPrayer.setMadhab(this.value)">' +
            '<option value="shafi" ' + (S.madhab !== 'hanafi' ? 'selected' : '') + '>العصر: الجمهور (الشافعي/المالكي/الحنبلي)</option>' +
            '<option value="hanafi" ' + (S.madhab === 'hanafi' ? 'selected' : '') + '>العصر: الحنفي</option>' +
          '</select>' +
        '</div>' +
      '</div>' +

      '<div class="mut">الحساب الحالي: ' + methodLabel + ' · حساب فلكي محلي 100% عبر مكتبة Adhan.js لأي نقطة على وجه الأرض.</div>' +
      transparencyHtml() +
      '</div></details>' +
      '<details class="card calm-disclosure prayer-details"><summary>إعدادات وتفاصيل — الأذان والتنبيهات</summary><div class="disclosure-body">' +
      '<div class="card">' +
        '<b>' + window.NoorApp.icon('bell', 18) + ' خيارات الأذان</b>' +
        '<div class="actions-row">' +
          '<button class="btn ' + (S.n.on ? 'btn-gold' : '') + '" type="button" onclick="NoorPrayer.toggleNotifications()">' + (S.n.on ? 'إيقاف التنبيهات' : 'تفعيل التنبيهات') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorApp.S.n.adhan=!NoorApp.S.n.adhan;NoorApp.sv();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">صوت الأذان: ' + (S.n.adhan ? 'مفعّل' : 'موقوف') + '</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.testAdhan()">اختبر الأذان</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.stopAdhan()">إيقاف الصوت</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.previewAdhan()">معاينة شاشة الأذان</button>' +
        '</div>' +
        '<div class="row" style="margin-top:8px">' +
          '<select aria-label="صوت الأذان" onchange="NoorApp.S.n.sound=this.value;NoorApp.sv();NoorPrayer.scheduleNativeNotifications()">' +
            '<option value="adhan1" ' + (S.n.sound === 'adhan1' ? 'selected' : '') + '>أذان الحرم المكي</option>' +
            '<option value="adhan2" ' + (S.n.sound === 'adhan2' ? 'selected' : '') + '>أذان الشيخ محمد رفعت</option>' +
          '</select>' +
          '<select aria-label="التنبيه المسبق" onchange="NoorApp.S.n.pre=+this.value;NoorApp.sv();NoorPrayer.scheduleNativeNotifications()">' +
            [0, 10, 15, 30].map(function (m) {
              return '<option value="' + m + '" ' + (Number(S.n.pre) === m ? 'selected' : '') + '>' + (m ? 'تنبيه قبل الصلاة بـ ' + N(m) + ' دقيقة' : 'عند دخول الوقت فقط') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="actions-row" style="margin-top:8px">' +
          '<button class="btn btn-outline" type="button" aria-pressed="' + Boolean(S.n.nightThird) + '" onclick="NoorApp.S.n.nightThird=!NoorApp.S.n.nightThird;NoorApp.sv();NoorPrayer.scheduleNativeNotifications();NoorPrayer.renderPrayer()">تذكير الثلث الأخير: ' + (S.n.nightThird ? 'مفعّل' : 'موقوف') + '</button>' +
        '</div>' +
        '<p class="mut" style="margin-bottom:0">تبدأ مراقبة المواقيت فور فتح التطبيق. في تطبيق أندرويد (APK) تُجدوَل تنبيهات الأذان محليًا في الخلفية تلقائيًا.</p>' +
      '</div></div></details>' +
      '<details class="card calm-disclosure prayer-details"><summary>إعدادات وتفاصيل — موثوقية الأذان والأداة</summary><div class="disclosure-body">' +
      reliabilityCardHtml() +
      '<div class="card">' +
        '<b>' + window.NoorApp.icon('clock', 18) + ' أداة الشاشة الرئيسية (Widget)</b>' +
        '<p class="mut" style="margin-bottom:0">يمكنك إضافة أداة مواقيت الصلاة والعدّ التنازلي لشاشة هاتفك الرئيسية من قائمة Widgets في الأندرويد.</p>' +
      '</div></div></details>';
    refreshReliabilityUi();
  }


  /* ===== قسم «موثوقية الأذان» (الإعدادات وصفحة المواقيت) =====
     يعرض ما يمكن التحقق منه فعلًا فقط: إذن الإشعارات وإذن التنبيهات
     الدقيقة عبر إضافة Capacitor إن وُجدت، وإذن إشعارات المتصفح على
     الويب. إعدادات البطارية/التشغيل التلقائي الخاصة بالشركات لا
     يمكن قراءتها من التطبيق/المتصفح، فنعرض خطواتها يدويًا بصدق. */
  const OEM_GUIDE = [
    ['xiaomi', 'Xiaomi / Redmi / POCO (MIUI/HyperOS)', [
      'الإعدادات ← التطبيقات ← نور الإسلام ← البطارية: اختر «بدون قيود».',
      'الإعدادات ← التطبيقات ← نور الإسلام ← فعّل «التشغيل التلقائي» (Autostart).',
      'افتح التطبيقات الأخيرة، واسحب بطاقة نور الإسلام لأسفل/اضغط مطولًا وفعّل القفل حتى لا يُغلق من الذاكرة.',
      'الإعدادات ← الإشعارات ← نور الإسلام: فعّل الإشعارات و«إظهار على شاشة القفل».'
    ]],
    ['samsung', 'Samsung (One UI)', [
      'الإعدادات ← العناية بالجهاز ← البطارية ← حدود الاستخدام في الخلفية: أزل نور الإسلام من «التطبيقات النائمة» و«النائمة بعمق».',
      'الإعدادات ← التطبيقات ← نور الإسلام ← البطارية: اختر «غير مقيّد».',
      'الإعدادات ← الإشعارات ← نور الإسلام: فعّل الإشعارات وإظهارها على شاشة القفل.'
    ]],
    ['oppo', 'Oppo / Realme (ColorOS)', [
      'الإعدادات ← البطارية ← إدارة البطارية/إعدادات متقدمة: اسمح لنور الإسلام بالعمل في الخلفية.',
      'الإعدادات ← التطبيقات ← نور الإسلام: فعّل «التشغيل التلقائي» و«السماح بالنشاط في الخلفية».',
      'في التطبيقات الأخيرة اقفل بطاقة نور الإسلام من زر القفل.'
    ]],
    ['vivo', 'Vivo / iQOO (Funtouch/OriginOS)', [
      'الإعدادات ← البطارية ← إدارة استهلاك الخلفية: اسمح لنور الإسلام باستهلاك عالٍ في الخلفية.',
      'الإعدادات ← التطبيقات ← نور الإسلام ← الأذونات: فعّل «التشغيل التلقائي».',
      'الإعدادات ← الإشعارات ← نور الإسلام: فعّل الإشعارات وشاشة القفل.'
    ]],
    ['huawei', 'Huawei / Honor (EMUI/MagicOS)', [
      'الإعدادات ← البطارية ← تشغيل التطبيقات: أوقف «الإدارة التلقائية» عن نور الإسلام وفعّل يدويًا: التشغيل التلقائي + التشغيل الثانوي + العمل في الخلفية.',
      'الإعدادات ← الإشعارات ← نور الإسلام: فعّل «السماح بالإشعارات» و«شاشة القفل».'
    ]],
    ['generic', 'هواتف أخرى (عام)', [
      'الإعدادات ← التطبيقات ← نور الإسلام ← البطارية: اختر «بدون قيود/غير مقيّد».',
      'ابحث في إعدادات هاتفك عن «التشغيل التلقائي» وفعّله لنور الإسلام إن وُجد.',
      'الإعدادات ← الإشعارات ← نور الإسلام: فعّل الإشعارات وإظهارها على شاشة القفل، واسمح بـ«التنبيهات الدقيقة/المنبهات» إن طلبها النظام.'
    ]]
  ];

  function detectOem() {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent.toLowerCase() : '';
    if (/xiaomi|redmi|poco|miui/.test(ua)) return 'xiaomi';
    if (/samsung|sm-/.test(ua)) return 'samsung';
    if (/oppo|realme|cph|rmx/.test(ua)) return 'oppo';
    if (/vivo|iqoo/.test(ua)) return 'vivo';
    if (/huawei|honor|emui/.test(ua)) return 'huawei';
    return 'generic';
  }

  function fmtLogTime(ms) {
    if (!ms) return '—';
    try {
      return new Date(ms).toLocaleString('ar-EG-u-nu-latn', {
        day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit'
      });
    } catch (e) { return new Date(ms).toLocaleString(); }
  }

  function adhanLogHtml() {
    const N = window.NoorApp.N;
    const log = readAdhanLog();
    const native = !!getNativeNotif();
    let html = '<div class="mut" style="margin-top:8px;line-height:1.9">';
    html += (native ? 'آخر جدولة: <b>' : 'آخر فحص للجدولة: <b>') + escHtml(fmtLogTime(log.scheduledAt)) + '</b>';
    if (native) {
      html += ' · إشعارات مجدولة مقدمًا: <b>' + N(log.scheduledCount) + '</b>';
      if (log.nextName) html += ' · التالي: <b>' + escHtml(log.nextName) + '</b> (' + escHtml(fmtLogTime(log.nextAt)) + ')';
    } else {
      html += ' · على الويب لا توجد جدولة نظام: التنبيه يعمل والتطبيق/الصفحة مفتوحة فقط.';
    }
    if (log.tz) html += '<br>المنطقة الزمنية عند الجدولة: <bdi dir="ltr">' + escHtml(log.tz) + '</bdi>';
    if (log.lastTestAt) html += '<br>آخر اختبار أذان: <b>' + escHtml(fmtLogTime(log.lastTestAt)) + '</b>';
    if (log.fired.length) {
      const srcLabels = { app: 'داخل التطبيق', observed: 'لوحظ مرور الوقت عند الفتح', 'notification-received': 'وصل إشعار النظام', 'notification-tap': 'فُتح من الإشعار' };
      html += '<br>آخر أوقات صلاة مسجلة: ' + log.fired.slice(0, 5).map(function (f) {
        return '<b>' + escHtml(f.name) + '</b> ' + escHtml(fmtLogTime(f.at)) +
          ' <span style="opacity:.75">(' + escHtml(srcLabels[f.src] || f.src || '') + ')</span>';
      }).join(' · ');
    } else {
      html += '<br>لا أوقات صلاة مسجلة بعد في السجل.';
    }
    html += '<br><span style="font-size:0.82rem">السجل محلي على هذا الجهاز فقط، لا يدخل النسخة الاحتياطية، وتمسحه إعادة ضبط التطبيق.</span></div>';
    return html;
  }

  function reliabilityCardHtml() {
    const S = window.NoorApp.S;
    const icon = window.NoorApp.icon;
    const detected = detectOem();
    const modeOpts = [['adhan', 'أذان كامل'], ['notify', 'تنبيه فقط'], ['silent', 'صامت']];
    const modesHtml = PRAYER_NAMES.map(function (pn) {
      const cur = prayerMode(pn);
      return '<div class="row adhan-mode-row"><span>' + pn + '</span>' +
        '<select aria-label="وضع تنبيه ' + pn + '" onchange="NoorPrayer.setPrayerMode(\'' + pn + '\',this.value)">' +
        modeOpts.map(function (o) {
          return '<option value="' + o[0] + '" ' + (cur === o[0] ? 'selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>';
    }).join('');
    const oemHtml = OEM_GUIDE.map(function (g) {
      const open = g[0] === detected ? ' open' : '';
      const tag = g[0] === detected && detected !== 'generic' ? ' — يبدو أن هذا هاتفك' : '';
      return '<details class="oem-guide"' + open + '><summary>' + escHtml(g[1]) + tag + '</summary>' +
        '<ol style="margin:6px 0 4px;padding-inline-start:20px;line-height:1.9">' +
        g[2].map(function (step) { return '<li>' + escHtml(step) + '</li>'; }).join('') +
        '</ol></details>';
    }).join('');
    return '<div class="card" data-adhan-reliability>' +
      '<b>' + icon('bell', 18) + ' موثوقية الأذان</b>' +
      '<div data-adhan-perm class="mut" style="margin-top:8px;line-height:1.9">جاري فحص الأذونات…</div>' +
      '<div class="actions-row">' +
        '<button class="btn btn-gold" type="button" onclick="NoorPrayer.testAdhan()">' + icon('bell', 16) + ' اختبر الأذان</button>' +
        '<button class="btn btn-outline" type="button" onclick="NoorPrayer.scheduleNativeNotifications().then(function(){NoorPrayer.refreshReliabilityUi()});NoorApp.toast(\'أُعيدت جدولة تنبيهات الصلاة\')">إعادة جدولة الآن</button>' +
        (S.n && S.n.on ? '' : '<button class="btn btn-outline" type="button" onclick="NoorPrayer.toggleNotifications()">تفعيل التنبيهات</button>') +
      '</div>' +
      '<div style="margin-top:10px;font-weight:700">وضع التنبيه لكل صلاة</div>' +
      '<p class="mut" style="margin:4px 0 8px">«أذان كامل»: إشعار بصوت الأذان وشاشة الأذان داخل التطبيق. «تنبيه فقط»: إشعار واهتزاز بلا أذان. «صامت»: لا تنبيه لهذه الصلاة (ولا تنبيهها المسبق).</p>' +
      modesHtml +
      '<div data-adhan-log>' + adhanLogHtml() + '</div>' +
      '<div style="margin-top:12px;font-weight:700">إن تأخر الأذان أو لم يصل (إعدادات الشركة المصنّعة)</div>' +
      '<p class="mut" style="margin:4px 0 8px">بعض الشركات توقف التطبيقات في الخلفية توفيرًا للبطارية. لا يمكن للتطبيق قراءة هذه الإعدادات أو تغييرها، فطبّق خطوات هاتفك مرة واحدة:</p>' +
      oemHtml +
      '<p class="mut" style="margin-bottom:0;font-size:0.84rem">تُجدوَل التنبيهات 14 يومًا مقدمًا في تطبيق أندرويد، وتُعاد جدولتها عند فتح التطبيق وعند تغيّر المنطقة الزمنية، ويعيدها نظام أندرويد بعد إعادة تشغيل الهاتف. على الويب يعمل التنبيه والصفحة مفتوحة فقط.</p>' +
      '</div>';
  }

  async function refreshReliabilityUi() {
    const holders = document.querySelectorAll('[data-adhan-perm]');
    const logHolders = document.querySelectorAll('[data-adhan-log]');
    logHolders.forEach(function (h) { h.innerHTML = adhanLogHtml(); });
    if (!holders.length) return;
    const icon = window.NoorApp.icon;
    const S = window.NoorApp.S;
    const ln = getNativeNotif();
    let html = '';
    if (ln) {
      let permState = 'unknown';
      try {
        if (typeof ln.checkPermissions === 'function') {
          const res = await ln.checkPermissions();
          permState = res && res.display ? res.display : 'unknown';
        }
      } catch (e) {}
      html += permState === 'granted'
        ? icon('check', 16) + ' إذن الإشعارات: <b>ممنوح</b><br>'
        : permState === 'denied'
          ? icon('alert', 16) + ' إذن الإشعارات: <b>مرفوض</b> — فعّله من إعدادات أندرويد ← التطبيقات ← نور الإسلام ← الإشعارات.<br>'
          : icon('alert', 16) + ' إذن الإشعارات: لا يمكن التحقق منه من إضافة الإشعارات الحالية.<br>';
      if (typeof ln.checkExactNotificationSetting === 'function') {
        try {
          const ex = await ln.checkExactNotificationSetting();
          const st = ex && ex.exact_alarm;
          if (st === 'granted') html += icon('check', 16) + ' إذن «التنبيهات الدقيقة»: <b>مفعّل</b> — يصل الأذان في وقته بالضبط.<br>';
          else if (st === 'denied') {
            html += icon('alert', 16) + ' إذن «التنبيهات الدقيقة»: <b>غير مفعّل</b> — قد يتأخر الأذان دقائق. ' +
              '<button class="btn btn-gold hm-sm-btn" type="button" onclick="NoorPrayer.openExactAlarmSettings()">تفعيل من إعدادات أندرويد</button><br>';
          }
        } catch (e) {}
      } else {
        html += 'إذن «التنبيهات الدقيقة»: لا يمكن التحقق منه من إضافة الإشعارات الحالية.<br>';
      }
      html += 'إعدادات البطارية والتشغيل التلقائي الخاصة بالشركة: لا يمكن التحقق منها من داخل التطبيق — راجع الخطوات بالأسفل.';
    } else if (typeof Notification !== 'undefined') {
      const p = Notification.permission;
      html += p === 'granted'
        ? icon('check', 16) + ' إذن إشعارات المتصفح: <b>ممنوح</b> (يعمل والصفحة مفتوحة).<br>'
        : p === 'denied'
          ? icon('alert', 16) + ' إذن إشعارات المتصفح: <b>مرفوض</b> — فعّله من إعدادات المتصفح لهذا الموقع.<br>'
          : icon('alert', 16) + ' إذن إشعارات المتصفح: <b>لم يُطلب بعد</b> — فعّل التنبيهات من زر التفعيل.<br>';
      html += 'التنبيهات الدقيقة وإعدادات البطارية/التشغيل التلقائي: لا يمكن التحقق منها من المتصفح.';
    } else {
      html += 'هذا المتصفح لا يدعم الإشعارات، ولا يمكن التحقق من إعدادات البطارية/التشغيل التلقائي منه.';
    }
    html += '<br>التنبيهات في التطبيق: <b>' + (S.n && S.n.on ? 'مفعّلة' : 'موقوفة') + '</b>' +
      ' · صوت الأذان: <b>' + (S.n && S.n.adhan === false ? 'موقوف' : 'مفعّل') + '</b>';
    document.querySelectorAll('[data-adhan-perm]').forEach(function (h) { h.innerHTML = html; });
  }

  // Android 12+ exact-alarm permission: without it adhan notifications
  // may arrive minutes late. Native only — the holder stays empty on
  // web, and when the plugin lacks the API nothing is shown (no
  // invented state).
  async function refreshExactAlarmUi() {
    refreshReliabilityUi();
    const holder = document.getElementById('exact-alarm-ui');
    if (!holder) return;
    const ln = getNativeNotif();
    if (!ln || typeof ln.checkExactNotificationSetting !== 'function') {
      holder.innerHTML = '';
      return;
    }
    try {
      const res = await ln.checkExactNotificationSetting();
      const state = res && res.exact_alarm;
      if (!document.getElementById('exact-alarm-ui')) return;
      if (state === 'granted') {
        holder.innerHTML = '<p class="mut" style="margin:8px 0 0">' + window.NoorApp.icon('check', 16) +
          ' إذن «التنبيهات الدقيقة» مفعّل — يصل الأذان في وقته بالضبط.</p>';
      } else if (state === 'denied') {
        holder.innerHTML = '<div class="row" style="margin-top:10px">' +
          '<span>إذن «التنبيهات الدقيقة» غير مفعّل — قد يتأخر الأذان دقائق عن وقته.</span>' +
          '<button class="btn btn-gold" type="button" onclick="NoorPrayer.openExactAlarmSettings()">تفعيل من إعدادات أندرويد</button></div>';
      } else {
        holder.innerHTML = '';
      }
    } catch (e) {
      holder.innerHTML = '';
    }
  }

  async function openExactAlarmSettings() {
    const ln = getNativeNotif();
    if (!ln || typeof ln.changeExactNotificationSetting !== 'function') return;
    try {
      await ln.changeExactNotificationSetting();
    } catch (e) {}
    // Re-check after returning from system settings (also on focus).
    setTimeout(refreshExactAlarmUi, 800);
    const onVis = function () {
      if (!document.hidden) {
        document.removeEventListener('visibilitychange', onVis);
        refreshExactAlarmUi();
        scheduleNativeNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVis);
  }

  let alignedVibrated = false;


  function compassRoseSvg() {
    let ticks = '';
    for (let i = 0; i < 72; i++) {
      const a = i * 5;
      const long = i % 3 === 0;
      const rad = (a - 90) * Math.PI / 180;
      const r1 = long ? 76 : 82;
      const x1 = (100 + r1 * Math.cos(rad)).toFixed(1);
      const y1 = (100 + r1 * Math.sin(rad)).toFixed(1);
      const x2 = (100 + 88 * Math.cos(rad)).toFixed(1);
      const y2 = (100 + 88 * Math.sin(rad)).toFixed(1);
      ticks += '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke-width="' + (long ? 1.7 : 0.8) + '"/>';
    }
    return '<svg class="compass-rose" viewBox="0 0 200 200" aria-hidden="true">' +
      '<circle cx="100" cy="100" r="93" fill="none" stroke="var(--gold)" stroke-width="1.1" opacity=".45"/>' +
      '<g stroke="currentColor" opacity=".42" stroke-linecap="round">' + ticks + '</g>' +
      '<circle cx="100" cy="100" r="70" fill="none" stroke="currentColor" stroke-width=".8" opacity=".18"/>' +
      '<path d="M100 26l4.6 11.4L100 34.6l-4.6 2.8z" fill="var(--gold)" opacity=".9"/>' +
      '</svg>';
  }

  function renderQibla() {
    const app = document.getElementById('app');
    const loc = getCoords();
    const ic = window.NoorApp.icon;
    alignedVibrated = false;
    app.innerHTML =
      '<h1 class="page-title">اتجاه القبلة الشريفة</h1>' +
      '<div class="card" style="text-align:center">' +
        '<div class="actions-row" style="justify-content:center;margin-top:0">' +
          '<button class="btn" type="button" onclick="NoorPrayer.detectQibla()">' + ic('mapPin', 18) + ' تحديد موقعي وتشغيل البوصلة</button>' +
          '<button class="btn btn-outline" type="button" onclick="NoorPrayer.calibrateQibla()">' + ic('refresh', 18) + ' معايرة</button>' +
        '</div>' +
        '<div id="qibla-compass" class="compass" aria-label="بوصلة القبلة">' +
          compassRoseSvg() +
          '<span class="compass-label n">ش</span>' +
          '<span class="compass-label s">ج</span>' +
          '<span class="compass-label e">ق</span>' +
          '<span class="compass-label w">غ</span>' +
          '<div id="qibla-needle" class="needle">' +
            '<span class="kaaba-pin" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" width="18" height="18"><rect x="3.2" y="6.2" width="17.6" height="12.8" rx="1.6" fill="#0d1a14"/><path d="M3.2 6.2h17.6" stroke="#e5c158" stroke-width="1.5"/><path d="M3.2 9.8h17.6" stroke="#e5c158" stroke-width="2.4"/><rect x="10.4" y="12.6" width="3.2" height="6.4" rx=".6" fill="#e5c158" opacity=".75"/></svg>' +
            '</span>' +
          '</div>' +
        '</div>' +
        '<div id="qibla-status" class="badge" style="display:none;margin:6px auto"></div>' +
        '<div id="qibla-info" class="mut"></div>' +
        '<div id="qibla-sensor-note" class="mut" style="font-size:.82rem;margin-top:6px"></div>' +
      '</div>';
    setQiblaCoords(loc.lat, loc.lng, '(بحسب ' + escHtml(loc.name) + ')');
  }

  function setQiblaCoords(lat, lng, note) {
    if (typeof window.adhan === 'undefined') return;
    const coords = new window.adhan.Coordinates(lat, lng);
    qiblaBearing = window.adhan.Qibla(coords);
    const infoEl = document.getElementById('qibla-info');
    const needle = document.getElementById('qibla-needle');
    const N = window.NoorApp.N;
    const kaabaKm = (function () {
      const R = 6371, dLat = (21.4225 - lat) * Math.PI / 180, dLng = (39.8262 - lng) * Math.PI / 180;
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * Math.PI / 180) * Math.cos(21.4225 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
      return Math.round(2 * R * Math.asin(Math.sqrt(a)));
    })();
    if (infoEl) infoEl.innerHTML = 'اتجاه القبلة: <b><bdi dir="ltr">' + N(Math.round(qiblaBearing)) + '°</bdi></b> من الشمال الحقيقي ' + note +
      '<br>المسافة إلى الكعبة: <b><bdi dir="ltr">' + N(kaabaKm.toLocaleString('en-US')) + '</bdi> كم</b> تقريبًا';
    if (needle) needle.style.transform = 'rotate(' + qiblaBearing + 'deg)';
  }

  function detectQibla() {
    const loc = getCoords();
    const fallback = function () {
      setQiblaCoords(loc.lat, loc.lng, '(بحسب ' + escHtml(loc.name) + ' لعدم توفر إذن الموقع)');
      startCompassSensor();
    };
    if (!navigator.geolocation) return fallback();
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        setQiblaCoords(pos.coords.latitude, pos.coords.longitude, '(من موقعك الفعلي)');
        startCompassSensor();
      },
      fallback,
      { timeout: 10000 }
    );
  }

  async function startCompassSensor() {
    let got = false;
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') throw new Error('denied');
      }
    } catch (e) {}

    stopCompassSensor();

    const hasAbs = 'ondeviceorientationabsolute' in window;
    const headingSamples = [];
    const loc = getCoords();
    const isEgypt = loc.lat >= 22 && loc.lat <= 32 && loc.lng >= 24 && loc.lng <= 37;
    const declination = isEgypt ? 4 : 0;
    const noteEl = document.getElementById('qibla-sensor-note');
    const likelyIos = typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';
    if (noteEl) {
      noteEl.textContent = likelyIos
        ? 'اتجاه الجهاز من مستشعر iOS مرجعه الشمال الحقيقي مباشرة.'
        : hasAbs
          ? (isEgypt ? 'البوصلة مصحّحة للانحراف المغناطيسي (~4° شرقًا في مصر) والاتجاه نحو الشمال الحقيقي.' : '')
          : 'البوصلة تستخدم المستشعر النسبي — قد تكون الدقة أقل';
    }

    orientationHandler = function (e) {
      // Route-leave cleanup: if the qibla page is gone, unregister
      // instead of running (and vibrating) forever in the background.
      if (!document.getElementById('qibla-needle')) { stopCompassSensor(); return; }
      const hasWebkit = e.webkitCompassHeading !== undefined && e.webkitCompassHeading !== null;
      const baseHeading = hasWebkit
        ? e.webkitCompassHeading
        : (e.alpha !== null && e.alpha !== undefined ? 360 - e.alpha : null);
      const needle = document.getElementById('qibla-needle');
      const compass = document.getElementById('qibla-compass');
      const statusEl = document.getElementById('qibla-status');
      const nEl = document.getElementById('qibla-sensor-note');
      if (baseHeading !== null && needle && qiblaBearing !== null) {
        got = true;
        if (nEl) {
          if (!hasAbs && !hasWebkit) {
            nEl.textContent = 'البوصلة تستخدم المستشعر النسبي — قد تكون الدقة أقل';
          } else if (hasWebkit) {
            nEl.textContent = 'اتجاه الجهاز من مستشعر iOS مرجعه الشمال الحقيقي مباشرة.';
          } else {
            nEl.textContent = isEgypt ? 'البوصلة مصحّحة للانحراف المغناطيسي (~4° شرقًا في مصر) والاتجاه نحو الشمال الحقيقي.' : '';
          }
        }
        const screenAngle = (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number')
          ? window.screen.orientation.angle
          : (typeof window.orientation === 'number' ? window.orientation : 0);
        // iOS webkitCompassHeading is already referenced to true
        // north; adding magnetic declination again double-applies
        // it (~4° error in Egypt). Declination only corrects the
        // Android alpha (magnetic) path.
        const rawHeading = ((baseHeading - screenAngle + (hasWebkit ? 0 : declination)) % 360 + 360) % 360;
        headingSamples.push(rawHeading);
        if (headingSamples.length > 5) headingSamples.shift();
        let sumSin = 0;
        let sumCos = 0;
        for (let i = 0; i < headingSamples.length; i++) {
          const rad = headingSamples[i] * Math.PI / 180;
          sumSin += Math.sin(rad);
          sumCos += Math.cos(rad);
        }
        const heading = ((Math.atan2(sumSin, sumCos) * 180 / Math.PI) + 360) % 360;
        const delta = qiblaBearing - heading;
        needle.style.transform = 'rotate(' + delta + 'deg)';
        const diff = Math.abs((((delta % 360) + 540) % 360) - 180);
        const aligned = diff <= 8;
        if (compass) compass.classList.toggle('aligned', aligned);
        if (statusEl) {
          if (aligned) {
            statusEl.style.display = 'inline-flex';
            statusEl.innerHTML = window.NoorApp.icon('check', 16) + ' أنت متجه نحو القبلة تمامًا';
            if (!alignedVibrated) {
              alignedVibrated = true;
              if (navigator.vibrate) navigator.vibrate(60);
            }
          } else {
            statusEl.style.display = 'none';
            alignedVibrated = false;
          }
        }
      }
    };
    window.addEventListener(hasAbs ? 'deviceorientationabsolute' : 'deviceorientation', orientationHandler, true);

    setTimeout(function () {
      const infoEl = document.getElementById('qibla-info');
      if (!got && infoEl && !infoEl.dataset.warned) {
        infoEl.dataset.warned = '1';
        infoEl.innerHTML += '<br>' + window.NoorApp.icon('alert', 16) + ' لا يتوفر مستشعر بوصلة حي في هذا الجهاز؛ وجّه أعلى الشاشة نحو الشمال الحقيقي ثم اتبع السهم.';
      }
    }, 2200);
  }

  function stopCompassSensor() {
    if (orientationHandler) {
      window.removeEventListener('deviceorientationabsolute', orientationHandler, true);
      window.removeEventListener('deviceorientation', orientationHandler, true);
      orientationHandler = null;
    }
  }

  function calibrateQibla() {
    window.NoorApp.toast('حرّك الجهاز على شكل رقم 8 في الهواء وابتعد عن المعادن');
    startCompassSensor();
  }

  window.NoorPrayer = {
    CITIES: CITIES,
    METHODS: METHODS,
    formatTime12: formatTime12,
    init: init,
    calculateToday: calculateToday,
    inferMethodByCoords: inferMethodByCoords,
    nightBounds: nightBounds,
    getHijriOccasionInfo: getHijriOccasionInfo,
    getHijriNumericParts: getHijriNumericParts,
    openNearestMosque: openNearestMosque,
    syncWidgetData: syncWidgetData,
    getNextPrayerInfo: getNextPrayerInfo,
    fastingInfo: fastingInfo,
    scheduleNativeNotifications: scheduleNativeNotifications,
    selectCity: selectCity,
    filterCityList: filterCityList,
    toggleCityList: toggleCityList,
    setManualMethod: setManualMethod,
    migrateAutoMethod: migrateAutoMethod,
    getMethodLabel: getMethodLabel,
    calcInfo: calcInfo,
    transparencyHtml: transparencyHtml,
    setMadhab: setMadhab,
    useMyGps: useMyGps,
    toggleNotifications: toggleNotifications,
    testAlert: testAlert,
    testAdhan: testAdhan,
    setPrayerMode: setPrayerMode,
    prayerMode: prayerMode,
    reliabilityCardHtml: reliabilityCardHtml,
    refreshReliabilityUi: refreshReliabilityUi,
    playAdhan: playAdhan,
    stopAdhan: stopAdhan,
    previewAdhan: previewAdhan,
    showAdhanScreen: showAdhanScreen,
    timeZone: getTz,
    cityName: function () { try { return getCoords().name; } catch (e) { return ''; } },
    qiblaDeg: function () { try { const l = getCoords(); return (typeof window.adhan !== 'undefined') ? Math.round(window.adhan.Qibla(new window.adhan.Coordinates(l.lat, l.lng))) : null; } catch (e) { return null; } },
    skyStars: function () { return SKY_STARS; },
    skyState: skyState,
    skyIsNight: skyIsNight,
    sunriseTime: function () {
      try {
        if (!times.length) calculateToday();
        for (let i = 0; i < times.length; i++) if (times[i].name === 'الشروق') return times[i].time;
      } catch (e) {}
      return '';
    },
    kaabaSvg: function () { return KAABA_SVG; },
    renderPrayer: renderPrayer,
    renderQibla: renderQibla,
    detectQibla: detectQibla,
    calibrateQibla: calibrateQibla,
    stopCompassSensor: stopCompassSensor,
    refreshExactAlarmUi: refreshExactAlarmUi,
    openExactAlarmSettings: openExactAlarmSettings
  };
})();
