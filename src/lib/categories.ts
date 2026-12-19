/** Default categories with keywords (English, Roman Urdu, Urdu script) used by the voice parser. */

export type CategorySeed = {
  key: string;
  type: 'expense' | 'income';
  nameEn: string;
  nameUr: string;
  icon: string; // Ionicons name
  color: string;
  keywords: string[];
};

export const DEFAULT_CATEGORIES: CategorySeed[] = [
  {
    key: 'food', type: 'expense', nameEn: 'Food', nameUr: 'کھانا', icon: 'fast-food', color: '#F97316',
    keywords: ['food', 'khana', 'khaana', 'lunch', 'dinner', 'breakfast', 'nashta', 'nashtay', 'restaurant', 'hotel', 'machli', 'machhli', 'fish', 'chicken', 'murgi', 'biryani', 'pizza', 'burger', 'shawarma', 'chai', 'tea', 'coffee', 'karahi', 'tikka', 'bbq', 'roti', 'naan', 'kfc', 'mcdonalds', 'foodpanda', 'snacks', 'ice cream', 'mithai', 'کھانا', 'مچھلی', 'چائے', 'بریانی', 'ناشتہ', 'روٹی', 'چکن'],
  },
  {
    key: 'groceries', type: 'expense', nameEn: 'Groceries', nameUr: 'سودا سلف', icon: 'cart', color: '#84CC16',
    keywords: ['grocery', 'groceries', 'sabzi', 'sabji', 'vegetable', 'fruit', 'phal', 'doodh', 'milk', 'atta', 'aata', 'chawal', 'rice', 'daal', 'ghee', 'oil', 'cheeni', 'sugar', 'ration', 'sauda', 'anday', 'eggs', 'mart', 'store', 'سبزی', 'دودھ', 'آٹا', 'راشن', 'پھل', 'انڈے'],
  },
  {
    key: 'fuel', type: 'expense', nameEn: 'Fuel', nameUr: 'پٹرول', icon: 'speedometer', color: '#EAB308',
    keywords: ['petrol', 'petral', 'diesel', 'fuel', 'cng', 'lpg', 'tel dalwaya', 'pump', 'shell', 'pso', 'total parco', 'پٹرول', 'ڈیزل', 'تیل'],
  },
  {
    key: 'transport', type: 'expense', nameEn: 'Transport', nameUr: 'سفر', icon: 'car', color: '#0EA5E9',
    keywords: ['uber', 'careem', 'indrive', 'indriver', 'bykea', 'rickshaw', 'riksha', 'bus', 'taxi', 'train', 'metro', 'fare', 'kiraya gari', 'ticket', 'parking', 'toll', 'motorway', 'safar', 'سفر', 'رکشہ', 'ٹیکسی', 'کرایہ گاڑی'],
  },
  {
    key: 'bills', type: 'expense', nameEn: 'Bills', nameUr: 'بل', icon: 'flash', color: '#6366F1',
    keywords: ['bill', 'bijli', 'electricity', 'gas', 'sui gas', 'paani', 'water', 'internet', 'wifi', 'ptcl', 'load', 'easyload', 'recharge', 'package', 'mobile', 'netflix', 'subscription', 'بجلی', 'گیس', 'بل', 'پانی', 'انٹرنیٹ'],
  },
  {
    key: 'rent', type: 'expense', nameEn: 'Rent', nameUr: 'کرایہ', icon: 'home', color: '#14B8A6',
    keywords: ['rent', 'kiraya', 'kiraaya', 'makan', 'house rent', 'کرایہ', 'مکان'],
  },
  {
    key: 'shopping', type: 'expense', nameEn: 'Shopping', nameUr: 'خریداری', icon: 'bag-handle', color: '#EC4899',
    keywords: ['shopping', 'kapre', 'kapray', 'kapde', 'clothes', 'dress', 'suit', 'shoes', 'joote', 'jootay', 'daraz', 'amazon', 'watch', 'perfume', 'kharidari', 'کپڑے', 'جوتے', 'خریداری'],
  },
  {
    key: 'health', type: 'expense', nameEn: 'Health', nameUr: 'صحت', icon: 'medkit', color: '#F43F5E',
    keywords: ['medicine', 'dawai', 'dawa', 'doctor', 'hospital', 'clinic', 'lab', 'test', 'pharmacy', 'chemist', 'dentist', 'ilaj', 'دوائی', 'دوا', 'ڈاکٹر', 'ہسپتال'],
  },
  {
    key: 'education', type: 'expense', nameEn: 'Education', nameUr: 'تعلیم', icon: 'school', color: '#8B5CF6',
    keywords: ['fees', 'fee', 'school', 'college', 'university', 'tuition', 'books', 'kitab', 'kitaben', 'course', 'stationery', 'فیس', 'سکول', 'کتاب'],
  },
  {
    key: 'family', type: 'expense', nameEn: 'Family & Gifts', nameUr: 'خاندان و تحائف', icon: 'gift', color: '#A855F7',
    keywords: ['gift', 'tohfa', 'eidi', 'eid', 'shadi', 'wedding', 'salami', 'family', 'ghar wale', 'ammi', 'abbu', 'bachay', 'bachon', 'تحفہ', 'عیدی', 'شادی'],
  },
  {
    key: 'charity', type: 'expense', nameEn: 'Charity', nameUr: 'صدقہ و خیرات', icon: 'heart', color: '#22C55E',
    keywords: ['sadqa', 'sadqah', 'sadaqah', 'zakat', 'khairat', 'charity', 'donation', 'masjid', 'صدقہ', 'زکوٰۃ', 'خیرات'],
  },
  {
    key: 'entertainment', type: 'expense', nameEn: 'Entertainment', nameUr: 'تفریح', icon: 'game-controller', color: '#06B6D4',
    keywords: ['movie', 'film', 'cinema', 'game', 'games', 'outing', 'ghoomna', 'trip', 'tafreeh', 'party', 'تفریح', 'فلم'],
  },
  {
    key: 'other', type: 'expense', nameEn: 'Other', nameUr: 'دیگر', icon: 'ellipsis-horizontal-circle', color: '#64748B',
    keywords: [],
  },
  {
    key: 'salary', type: 'income', nameEn: 'Salary', nameUr: 'تنخواہ', icon: 'briefcase', color: '#22C55E',
    keywords: ['salary', 'tankhwah', 'tankhah', 'tankha', 'pay', 'payroll', 'تنخواہ'],
  },
  {
    key: 'business', type: 'income', nameEn: 'Business', nameUr: 'کاروبار', icon: 'storefront', color: '#14B8A6',
    keywords: ['business', 'karobar', 'profit', 'munafa', 'sale', 'client', 'freelance', 'project', 'کاروبار', 'منافع'],
  },
  {
    key: 'transfer_in', type: 'income', nameEn: 'Received', nameUr: 'وصولی', icon: 'arrow-down-circle', color: '#0EA5E9',
    keywords: ['received', 'mila', 'mile', 'mili', 'wapis', 'return', 'refund', 'udhaar wapis', 'ملے', 'ملا', 'واپس'],
  },
  {
    key: 'other_income', type: 'income', nameEn: 'Other income', nameUr: 'دیگر آمدن', icon: 'add-circle', color: '#64748B',
    keywords: ['income', 'bonus', 'inaam', 'آمدن'],
  },
];

/** Category key used for SMS-imported transactions without a better guess. */
export function categoryForSmsKind(kind: string, type: 'income' | 'expense'): string {
  if (type === 'income') return 'transfer_in';
  switch (kind) {
    case 'bill':
      return 'bills';
    case 'card':
      return 'shopping';
    default:
      return 'other';
  }
}
