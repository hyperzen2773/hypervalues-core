# hypervalues-core

The data of [HyperValues](https://github.com/hyperzen2773/hypervalues): 154 values with their pictures, 266 ideologies, the categories and the questions. HyperValues itself has no data; it reads extensions, and this is the project's own.

There are no data files here. An extension is **a text file with one link on each line**, and each link holds one thing inside itself (a value, a picture, an ideology ...), the way a shared pack does. Open any line on the site's Link page to see what it holds.

| File | What it is | Link to choose it on the site's Extensions page |
| --- | --- | --- |
| `links.txt` | The project's data. The first link is the extension itself; the order of the lines is the order the site shows things in. | `https://raw.githubusercontent.com/hyperzen2773/hypervalues-core/main/links.txt` |
| `community.txt` | Links that people sent in. Nobody of the project has read them. | `https://raw.githubusercontent.com/hyperzen2773/hypervalues-core/main/community.txt` |

## Looking at it, changing it

A link cannot be read in a diff, so the tools of this repository turn it into readable files and back:

```
git clone https://github.com/hyperzen2773/hypervalues site        # the code of the site (it reads and makes links)
node tools/links.js check                                         # reads every link and checks it
node tools/links.js export links.txt my-folder                    # one readable JSON file for each link, in order
# edit the files in my-folder, add new ones (the number in front of the name is the place)
node tools/links.js import my-folder links.txt                    # makes the links again
node tools/links.js diff old.txt links.txt                        # what changed, readable
node tools/check_tools.js                                         # checks these tools themselves (on copies, in a temporary folder)
```

You can also make a link without any tool: on the site's **Link** page, paste the JSON of a value, an ideology ... and copy the link it gives, then add it to the file.

A pull request gets a readable list of what its links change (the `review` check), and the `check` workflow reads every link and runs the checks of the site on this data.

## Sending a link without a pull request

Open an issue with **Send a link**. A bot reads it, checks what it holds, and opens a pull request that adds it to `community.txt`; a maintainer merges it. Anyone can choose that extension; nobody gets it without choosing.

## License

[CC BY-NC-SA 4.0](./LICENSE), like HyperValues, which is a modified version of NeoValues by neomediavalist.
