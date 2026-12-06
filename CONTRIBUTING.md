# Helping with the data

The data is in links (see the README). There are two ways to give a thing:

- **A link, no pull request:** make it on the site's **Link** page (paste the JSON of the thing, copy the link), or copy the link of an existing item with **Copy link** on its page, then open an issue with **Send a link**. A bot checks it and opens a pull request that adds it to `community.txt`; a maintainer merges it.
- **A pull request:** `node tools/links.js export` the file you want to change, edit or add the JSON files, `import` them back, and open the pull request. Say in it what you change and why. The `review` check lists what the links change.

What each kind of thing holds (the same as in EXTENSIONS.md of the site):

| kind | fields |
| --- | --- |
| `category` | `id`, `title` |
| `value` | `id`, `category`, `name`, `definition`, `source` (empty, `ai` or an https link) |
| `icon` | `value` (an id), `svg` (the picture of that value) |
| `ideology` | `name`, `group`, `color` (`#rrggbb`), `definition`, `stances` ({ value id: -1 to 1 }), `keys` |
| `questions` | `category`, `questions` (a list; the first is where the quiz starts) |
| `question` | `category`, `question` (one question, added to its category) |
| `order` | `groups` ([ { name, ideologies } ]) |
| `description` | `name`, `text` |
| `stance` | `ideology` (a name), `value` (an id), `score` (changes one stance; 0 takes it away) |

A value id has letters, digits and `_`, and starts with a letter. Name the values an ideology mentions in its definition, with the name of the value in parentheses, as the other definitions do. A pull request is checked: every link must be valid, the ranking must still put an ideology first when answered with its own stances, and the report of where the quiz is weak must not get worse.

You can also make an extension of your own instead of changing this one: see EXTENSIONS.md in the site's repository.
