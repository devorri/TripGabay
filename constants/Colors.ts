const navy = '#001F3F'; 
const gold = '#EBC351'; // High-end Gold
const pureWhite = '#FFFFFF';
const softBlack = '#1A1A1A';

export default {
  light: {
    text: navy,
    background: pureWhite,
    tint: gold, // Gold for active icons and buttons
    tabIconDefault: '#999',
    tabIconSelected: navy, // Navy for selected tabs
    accent: gold,
    secondaryText: softBlack,
  },
  dark: {
    text: pureWhite,
    background: navy,
    tint: gold,
    tabIconDefault: '#ccc',
    tabIconSelected: gold,
  },
};