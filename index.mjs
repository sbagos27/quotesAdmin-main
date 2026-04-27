import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';
const app = express();
app.set('view engine', 'ejs');
app.use(express.static('public'));

//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "m7wltxurw8d2n21q.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "zovyyv57s78hw9lh",
    password: "ad3pz658rb3fcadr",
    database: "l8nygxrz47fizl99",
    connectionLimit: 10,
    waitForConnections: true
});

app.set('trust proxy', 1) // trust first proxy
app.use(session({
  secret: 'keyboard cat',
  resave: false,
  saveUninitialized: true
//   cookie: { secure: true }
}))

app.use((req, res, next) => {
   res.locals.fullName = req.session.fullName || "";
   next(); //next middleware/route
});

//routes
app.get('/', (req, res) => {
   res.render('login.ejs')
});

app.get('/home', isUserAuthenticated, (req, res) => {
   res.render('home.ejs')
});

app.get('/profile', isUserAuthenticated, (req, res) => {
  res.render('profile.ejs')
});

app.get('/settings', isUserAuthenticated,  (req, res) => {
  res.render("settings.ejs")
});

app.get('/logout', (req, res) => {
   req.session.destroy();
   res.redirect("/");
});

//route that checks username and password
app.post('/loginProcess', async (req, res) => {
//    let username = req.body.username;
//    let password = req.body.password;
   let {username, password} = req.body;
   console.log(username + ": " + password);

   let hashedPassword = "";

   let sql = `SELECT *
              FROM admin
              WHERE username = ?`;
   const [rows] = await pool.query(sql, [username]);

   if (rows.length > 0) { //username was found in the database
       hashedPassword = rows[0].password;
   }
 
   const match = await bcrypt.compare(password, hashedPassword);

   if (match) {
     req.session.authenticated = true;
     req.session.fullName = rows[0].firstName + " " + rows[0].lastName;
     res.render('welcome.ejs', {"fullName":req.session.fullName});
   } else {
     let loginError = "Wrong Credentials! Try again!"
     //res.locals.loginError = "wrong credentials"
     res.render('login.ejs', {loginError});
   }
});

//middleware functions

function isUserAuthenticated(req, res, next){
    if (req.session.authenticated) { 
      next();
   } else {
     res.redirect("/");
   }
}

//Gets all quotes from database and display them
app.get('/quotes', isUserAuthenticated, async(req, res) => {
   let sql = `SELECT quoteId, quote
              FROM quotes
              ORDER BY quote`;
   const [quotes] = await pool.query(sql);           
   res.render('quotes.ejs', {quotes})
});

//Getting all info for a specific quote based on the quoteId
app.get('/updateQuote', isUserAuthenticated, async(req, res) => {
   let quoteId = req.query.quoteId;
   let sql = `SELECT *
              FROM quotes
              WHERE quoteId = ?`;
   const [quoteInfo] = await pool.query(sql, [quoteId]);              

   let sql2 = `SELECT authorId, firstName, lastName
               FROM authors
               ORDER BY lastName`;
   const [authorList] = await pool.query(sql2);     
   
   let sql3 = `SELECT DISTINCT category FROM quotes ORDER BY category`;
   const [categoryList] = await pool.query(sql3);
           
   res.render('updateQuote.ejs', {quoteInfo, authorList, categoryList})
});

app.post('/updateQuote', isUserAuthenticated, async (req, res) => {
   let quote = req.body.quote;
   let authorId = req.body.authorId;
   let category = req.body.category;
   let likes = req.body.likes;
   let quoteId = req.body.quoteId;

   let sql = `UPDATE quotes
              SET
              quote = ?,
              authorId = ?,
              category = ?,
              likes = ?
              WHERE quoteId = ?
              `;
   let sqlParams = [quote, authorId, category, likes, quoteId];              
   const [rows] = await pool.query(sql, sqlParams);
   console.log(sqlParams)
   res.redirect('/quotes')
});


app.get('/authors', isUserAuthenticated, async (req, res) => {
   let sql = `SELECT authorId, firstName, lastName
              FROM authors
              ORDER BY lastName`;
    const [authors] = await pool.query(sql); 
    console.log(authors);              
   res.render('authors.ejs', {authors})
});

//Displays the form to update an existing author
app.get('/updateAuthor', isUserAuthenticated, async (req, res) => {
   let authorId = req.query.authorId;
   let sql = `SELECT *, DATE_FORMAT(dob, '%Y-%m-%d') ISOdob, DATE_FORMAT(dod, '%Y-%m-%d') ISOdod
              FROM authors
              WHERE authorId = ?`;
   const [authorInfo] = await pool.query(sql, [authorId]); 
   res.render('updateAuthor.ejs', {authorInfo})
});

app.post('/updateAuthor', isUserAuthenticated, async (req, res) => {
   let firstName = req.body.firstName;
   let lastName = req.body.lastName;
   let dob = req.body.dob;
   let sex = req.body.sex;
   let authorId = req.body.authorId;

   let sql = `UPDATE authors
              SET
              firstName = ?,
              lastName = ?,
              dob = ?,
              sex = ?
              WHERE authorId = ?
              `;
   let sqlParams = [firstName, lastName, dob, sex, authorId];              
   const [rows] = await pool.query(sql, sqlParams);
   res.redirect('/authors')
});

//route to display the form to add a new author
app.get('/addAuthor', isUserAuthenticated, (req, res) => {
   res.render('addAuthor')
});

//route to save the author info into the database
app.post('/addAuthor', isUserAuthenticated, async (req, res) => {

    let firstName = req.body.firstName;
    let lastName = req.body.lastName;
    let dob = req.body.dob;
    let bio = req.body.bio;

    let sql = `INSERT INTO authors
               (firstName, lastName, dob, biography)
               VALUES
               (?, ?, ?, ?)`;
    let sqlParams = [firstName, lastName, dob, bio];

    const [rows] = await pool.query(sql, sqlParams);

   res.redirect('/home');

});

app.get('/deleteAuthor', isUserAuthenticated, async(req, res) => {
   let authorId = req.query.authorId;
   let sql = `DELETE FROM authors WHERE authorId = ?`;

   await pool.query(sql, authorId);

   res.redirect('/authors')
});

//route to display the form to add a new quote
app.get('/addQuote', isUserAuthenticated, (req, res) => {

    //get list of authors
    //get list of categories

   res.render('addQuote.ejs')
});


app.get("/dbTest", async(req, res) => {
   try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest
app.listen(3000, ()=>{
    console.log("Express server running")
})
