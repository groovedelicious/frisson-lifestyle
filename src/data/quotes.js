export const quotesLibrary = [
  { text: "Life shrinks or expands in proportion to one's courage.", author: "Anaïs Nin" },
  { text: "The purpose of life is to live it, to taste experience to the utmost, to reach out eagerly and without fear for newer and richer experience.", author: "Eleanor Roosevelt" },
  { text: "A ship in harbour is safe, but that is not what ships are built for.", author: "John A. Shedd" },
  { text: "Twenty years from now you will be more disappointed by the things you didn't do than by the ones you did.", author: "Mark Twain" },
  { text: "Man cannot discover new oceans unless he has the courage to lose sight of the shore.", author: "André Gide" },
  { text: "The biggest adventure you can take is to live the life of your dreams.", author: "Oprah Winfrey" },
  { text: "Security is mostly a superstition. Life is either a daring adventure or nothing.", author: "Helen Keller" },
  { text: "Not all those who wander are lost.", author: "J.R.R. Tolkien" },
  { text: "If you think adventure is dangerous, try routine. It is lethal.", author: "Paulo Coelho" },
  { text: "Do not go where the path may lead, go instead where there is no path and leave a trail.", author: "Ralph Waldo Emerson" },
  { text: "We live in a wonderful world that is full of beauty, charm and adventure. There is no end to the adventures we can have if only we seek them with our eyes open.", author: "Jawaharlal Nehru" },
  { text: "One way to get the most out of life is to look upon it as an adventure.", author: "William Feather" },
  { text: "Jobs fill your pocket, but adventures fill your soul.", author: "Jaime Lyn Beatty" },
  { text: "In the middle of difficulty lies opportunity.", author: "Albert Einstein" },
  { text: "Only those who risk going too far can possibly find out how far they can go.", author: "T.S. Eliot" },
  { text: "Adventure is worthwhile in itself.", author: "Amelia Earhart" },
  { text: "The world is big, and I want to have a good look at it before it gets dark.", author: "John Muir" },
  { text: "Comfort is the enemy of achievement.", author: "Farrah Gray" },
  { text: "It is not the mountain we conquer, but ourselves.", author: "Edmund Hillary" },
  { text: "The real voyage of discovery consists not in seeking new landscapes, but in having new eyes.", author: "Marcel Proust" },
  { text: "To live would be an awfully big adventure.", author: "J.M. Barrie" },
  { text: "Wilderness is not a luxury but a necessity of the human spirit.", author: "Edward Abbey" },
  { text: "You must do the thing you think you cannot do.", author: "Eleanor Roosevelt" },
  { text: "The glories of nature. What are men compared to rocks and mountains?", author: "Jane Austen" },
  { text: "Between every two pines is a doorway to a new world.", author: "John Muir" },
  { text: "Life begins at the end of your comfort zone.", author: "Neale Donald Walsch" },
  { text: "Blessed are the curious for they shall have adventures.", author: "Lovelle Drachman" },
  { text: "Explore. Dream. Discover.", author: "Mark Twain" },
  { text: "The danger of an adventure is worth a thousand days of ease and comfort.", author: "Paulo Coelho" },
  { text: "Go where you feel most alive.", author: "Unknown" },
  { text: "The mountains are calling and I must go.", author: "John Muir" },
]

export function getDailyQuote() {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0)) / 86400000)
  return quotesLibrary[dayOfYear % quotesLibrary.length]
}
