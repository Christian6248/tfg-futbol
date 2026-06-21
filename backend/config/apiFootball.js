require('dotenv');

const apiFootballConfig = {
    headers: {
        'x-apisports-key': process.env.API_FOOTBALL_KEY,
        'x-rapidapi-host': process.env.API_FOOTBALL_HOST
    }
};

module.exports = apiFootballConfig;
