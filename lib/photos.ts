/** Free-to-use Unsplash photos, standing in until the Snug has its own. Swap an id for a file in /public/img and change `photo` to match. */
export const photo = (id: string, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=72`;
export const PHOTOS = {
  bar: '1725950236372-72efa8b96d25', fireplace: '1588099631365-aacc6480737b', pint: '1600960144142-82fae1c3a471', banjo: '1567811412267-ed8bb679f186', whistle: '1779278807185-6b7637d55c24',
  hills: '1590179921165-40b4891912c8', whiskey: '1649640547107-6bf197e3a30f', table: '1536392706976-e486e2ba97af', fish: '1764397557799-258db31fe6a4', pie: '1696935257293-9ec4f03074a1',
  burger: '1673166516558-3f1b88a22db8', mussels: '1757972367630-fbfcec63bb41', bloody: '1708278420032-19495f20d844', pour: '1546622891-02c72c1537b6',
};
