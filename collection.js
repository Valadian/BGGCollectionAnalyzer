BGG_API_TOKEN_PARTS = [
    "MzY5YzM4MzFmZjg5",
    "LWJkODgtZjc3NC03",
    "YzYyLWMyMzliMzUw"
]
decodeBggApiToken = function(){
    if(BGG_API_TOKEN_PARTS.length == 0){
        return ""
    }
    return atob(BGG_API_TOKEN_PARTS.join("")).split("").reverse().join("")
}

function BGGModel(){
    MINMAXPLAYER_NOTRECOMMENDED_OVERRIDE = 0.75
    this.colorPalette = ["#1f77b4","#ff7f0e","#2ca02c","#d62728","#9467bd","#8c564b","#e377c2","#7f7f7f","#bcbd22","#17becf"] //matplotlib tab10
    this.playerColors = {}
    this.username = ko.observable("berge403") //berge403,computerdaz,gibblefish,xtremedrummer7
    this.bggApiToken = decodeBggApiToken()
    this.loadingItemsRemaining = ko.observable(0)
    this.playerCounts = ko.observableArray([1,2,3,4,5,6,7,8,9,10])
    this.selectedPlayerCounts = ko.observableArray([]) 
    this.useBayesAvg = ko.observable(false)
    this.sortByScore = ko.observable(true)
    this.sortByWeight = ko.observable(false)
    this.preferredWeight = ko.observable(3.5).extend({ rateLimit: 250 });
    this.maxTime = ko.observable(600).extend({ rateLimit: 250 });
    this.all_games = ko.observableArray([])
    this.base_games = ko.computed(function(){
        return this.all_games().filter(g => g.subtype()=="boardgame")
    },this)
    this.categories = ko.computed(function(){
        return this.base_games().map(g => g.categories_with_expansions()).reduce((a,b)=> {
            for(var i of b){
                if(!(a.includes(i))){
                    a.push(i)
                }
            }
            return a
        },[]).sort()
    },this)
    this.selectedCategories = ko.observableArray([])
    this.removeSelectedCategory = category => {
        this.selectedCategories.remove(category)
    }
    this.mechanics = ko.computed(function(){
        return this.base_games().map(g => g.mechanics_with_expansions()).reduce((a,b)=> {
            for(var i of b){
                if(!(a.includes(i))){
                    a.push(i)
                }
            }
            return a
        },[]).sort()
    },this)
    this.selectedMechanics = ko.observableArray([])
    this.removeSelectedMechanic = mechanic => {
        this.selectedMechanics.remove(mechanic)
    }
    this.families = ko.computed(function(){
        return this.base_games().map(g => g.families_with_expansions()).reduce((a,b)=> {
            for(var i of b){
                if(!(a.includes(i))){
                    a.push(i)
                }
            }
            return a
        },[]).sort()
    },this)
    this.selectedFamilies = ko.observableArray([])
    this.removeSelectedFamily = family => {
        this.selectedFamilies.remove(family)
    }
    this.all_games_byid = {}
    // this.expansions = ko.observableArray([])
    // this.expansions_byid = {}
    this.score_player_scalar = function(ci){
        let player_scalar = 1
        if (this.selectedPlayerCounts().length>0){
            let player_scalars = this.selectedPlayerCounts().map(
                numplayers => ci.suggested_player_counts_with_expansions(numplayers).recommended_percvotes() + ci.suggested_player_counts_with_expansions(numplayers).best_percvotes()*2
            )
            player_scalar = player_scalars.reduce((a, b) => a + b)/player_scalars.length
        }
        return player_scalar
    }
    this.score_category_scalar = function(ci){
        let category_scalar = 1
        if (this.selectedCategories().length>0){
            category_scalar = 1 +  this.selectedCategories().map(mech => ci.categories_with_expansions().includes(mech)?1:0).reduce((a,b)=>a+b) // / this.selectedCategories().length
        }
        return category_scalar
    }
    this.score_mechanic_scalar = function(ci){
        let mechanic_scalar = 1
        if (this.selectedMechanics().length>0){
            mechanic_scalar = 1 +  this.selectedMechanics().map(mech => ci.mechanics_with_expansions().includes(mech)?1:0).reduce((a,b)=>a+b) // / this.selectedMechanics().length
        }
        return mechanic_scalar
    }
    this.score_family_scalar = function(ci){
        let family_scalar = 1
        if (this.selectedFamilies().length>0){
            family_scalar = 1 +  this.selectedFamilies().map(mech => ci.families_with_expansions().includes(mech)?1:0).reduce((a,b)=>a+b)
        }
        return family_scalar
    }
    this.score_weight_scalar = function(ci){
        let weight_scalar = 1
        if (this.sortByWeight()){
            weight_scalar = Math.max(0.25, 2.5 - (Math.abs(ci.stats_weight_avg()-this.preferredWeight())*1.5))
        }
        return weight_scalar
    }
    this.score_scalar = function(ci){
        let score_scalar = 1
        if (this.sortByScore()){
            score_scalar = (this.useBayesAvg()?ci.stats_rating_bayesavg():ci.stats_rating_avg())
        }
        return score_scalar
    }
    this.score = function(ci){
        return this.score_category_scalar(ci) * this.score_mechanic_scalar(ci) * this.score_family_scalar(ci) * this.score_weight_scalar(ci)*this.score_player_scalar(ci)*this.score_scalar(ci)
    }
    this.games_filtered_sorted = ko.computed(function(){
        let result = this.base_games()
        if(this.selectedPlayerCounts().length>0){
            result = result.filter(g => g.minplayers_with_expansions()<=Math.min(...this.selectedPlayerCounts()) && g.maxplayers_with_expansions()>=Math.max(...this.selectedPlayerCounts()))
        }
        result = result.filter(g => g.maxplaytime()<=this.maxTime()*1.25)
        // let scoreFunc = (ci) => {
            // let player_scalar = 1
            // if (this.selectedPlayerCounts().length>0){
            //     let player_scalars = this.selectedPlayerCounts().map(
            //         numplayers => ci.suggested_player_counts()[numplayers].recommended_percvotes() + ci.suggested_player_counts()[numplayers].best_percvotes()*2
            //     )
            //     player_scalar = player_scalars.reduce((a, b) => a + b)/player_scalars.length
            // }
            // let category_scalar = 1
            // if (this.selectedCategories().length>0){
            //     category_scalar = 1 +  this.selectedCategories().map(mech => ci.categories().includes(mech)?1:0).reduce((a,b)=>a+b) // / this.selectedCategories().length
            // }
            // let mechanic_scalar = 1
            // if (this.selectedMechanics().length>0){
            //     mechanic_scalar = 1 +  this.selectedMechanics().map(mech => ci.mechanics().includes(mech)?1:0).reduce((a,b)=>a+b) // / this.selectedMechanics().length
            // }
            // let weight_scalar = 1+1 - (Math.abs(ci.stats_weight_avg()-this.preferredWeight())/ci.stats_weight_avg())
            // let cate
            // return this.score_category_scalar(ci) * this.score_mechanic_scalar(ci) * this.score_weight_scalar(ci)*this.score_player_scalar(ci)*ci.stats_rating_bayesavg()
            // return this.score(ci)
        // }
        // result = result.sort((a,b)=> {
        //     if (this.score(a)<this.score(b)) {return -1 }
        //     if (this.score(a)>this.score(b)) {return 1 }
        //     return 0
        // }).reverse()
        result.sort((ci_a,ci_b)=> {
            a = this.score(ci_a)
            b = this.score(ci_b)
            if (isNaN(a) && isNaN(b)) return 0
            if (isNaN(a)) return -1
            if (isNaN(b)) return 1
            if (a>b) return 1
            if (b>a) return -1
            return 0
            // return this.score(a)-this.score(b)
        })//.reverse()
        result.reverse()
        return result
    },this)
    
    this.loaduser = () => {
        if(this.username().length>0){
            this.all_games([])
            this.all_games_byid = {}
            names = this.username().split(",")
            for(var name of names){
                if(!(name in this.playerColors)){
                    this.playerColors[name] = this.colorPalette[Object.keys(this.playerColors).length % this.colorPalette.length]
                }
                $("#loading").show()
                this.loadingItemsRemaining(0)
                $("#loadfailed").hide()
            //Get https://boardgamegeek.com/xmlapi2/collection?username=berge403
                processCollection(name).catch(e => {
                    console.log(e)
                    this.loadingItemsRemaining(0)
                    $("#loading").hide()
                    $("#loadfailed").show()
                }) //.then(onRejected= () => new Promise(r => setTimeout(r, 1000)).then(()=>processCollection(username)))

            }
        }
    }
}
getBggRequestHeaders = function(){
    const token = koModel.bggApiToken.trim()
    if(token.length == 0){
        return {}
    }
    return {
        Authorization: "Bearer "+token
    }
}
getCollection = function(username, params, attempt){
    params = params || {}
    attempt = attempt || 1
    const maxAttempts = 10
    const retryDelayMs = Math.min(30000, attempt * 3000)
    const searchParams = new URLSearchParams({
        username: username
    })
    for(var key in params){
        searchParams.set(key, params[key])
    }
    return $.ajax({
        url: "https://boardgamegeek.com/xmlapi2/collection?"+searchParams.toString(),
        method: "GET",
        headers: getBggRequestHeaders()
    }).then(
        (data, textStatus, xhr) => {
            if(xhr.status == 202){
                if(attempt >= maxAttempts){
                    return $.Deferred().reject("Collection request still queued after "+attempt+" attempts").promise()
                }
                return new Promise(resolve => setTimeout(resolve, retryDelayMs)).then(() => getCollection(username, params, attempt + 1))
            }
            if(xhr.status == 200){
                return data
            }
            return $.Deferred().reject(xhr.status+" "+textStatus).promise()
        },
        xhr => {
            return $.Deferred().reject(xhr.status+" "+xhr.statusText).promise()
        }
    )
}
getThingBatch = function(ids){
    return $.ajax({
        url: "https://boardgamegeek.com/xmlapi2/thing?stats=1&id="+ids.map(id => encodeURIComponent(id)).join(","),
        method: "GET",
        headers: getBggRequestHeaders()
    }).then(processThingData)
}
getThings = function(ids, hideLoadingWhenDone){
    hideLoadingWhenDone = hideLoadingWhenDone !== false
    if(!Array.isArray(ids)){
        return $.Deferred().reject("Invalid collection item ids to load").promise()
    }
    if(ids.length == 0){
        koModel.loadingItemsRemaining(0)
        if(hideLoadingWhenDone){
            $("#loading").hide()
        }
        return $.Deferred().resolve().promise()
    }
    koModel.loadingItemsRemaining(ids.length)
    const batchSize = 20
    const batchDelayMs = 2000
    const batches = []
    for(var i=0; i<ids.length; i+=batchSize){
        batches.push(ids.slice(i, i+batchSize))
    }
    return batches.reduce((chain, batch, index) => {
        return chain.then(() => {
            if(index == 0){
                return getThingBatch(batch).then(() => {
                    koModel.loadingItemsRemaining(Math.max(0, koModel.loadingItemsRemaining() - batch.length))
                })
            }
            return new Promise(resolve => setTimeout(resolve, batchDelayMs)).then(() => getThingBatch(batch)).then(() => {
                koModel.loadingItemsRemaining(Math.max(0, koModel.loadingItemsRemaining() - batch.length))
            })
        })
    }, Promise.resolve()).then(() => {
        koModel.loadingItemsRemaining(0)
        if(hideLoadingWhenDone){
            $("#loading").hide()
        }
    })
}
processThingData = function(data){
        let items = data.children[0].children
        for(var item of items){
            id = parseInt(item.attributes['id'].value)
            // isBoardgame = item.attributes['type'].value=="boardgame"
            var obj = koModel.all_games_byid[id]
            if (obj == undefined) {continue}
            //Have to set it from thing. collection is incorrect
            obj.subtype(item.attributes['type'].value)
            obj.description(item.getElementsByTagName('description')[0].textContent)
            obj.minplayers(parseInt(item.getElementsByTagName('minplayers')[0].attributes['value'].value))
            obj.maxplayers(parseInt(item.getElementsByTagName('maxplayers')[0].attributes['value'].value))
            polls = Array.from(item.getElementsByTagName('poll'))
            poll_suggested_numplayers = polls.filter(p => p.attributes["name"].value=="suggested_numplayers")[0]
            // totalvotes = parseInt(poll_suggested_numplayers.attributes['totalvotes'].value)
            poll_suggested_numplayers_results = poll_suggested_numplayers.getElementsByTagName('results')
            for(var results of poll_suggested_numplayers_results){
                numplayers = results.attributes['numplayers'].value
                if(numplayers>12){continue}
                if (numplayers.includes("+")){
                    continue
                }
                numplayers = parseInt(numplayers)
                suggested = obj.suggested_player_counts()[numplayers]
                result_elems = Array.from(results.getElementsByTagName('result'))
                best = result_elems.filter(r => r.attributes['value'].value=="Best")[0]
                suggested.best_numvotes(parseInt(best.attributes['numvotes'].value))
                recommended =result_elems.filter(r => r.attributes['value'].value=="Recommended")[0]
                suggested.recommended_numvotes(parseInt(recommended.attributes['numvotes'].value))
                notrecommended = result_elems.filter(r => r.attributes['value'].value=="Not Recommended")[0]
                suggested.notrecommended_numvotes(parseInt(notrecommended.attributes['numvotes'].value))
                totalvotes = suggested.best_numvotes() + suggested.recommended_numvotes() + suggested.notrecommended_numvotes()
                //calculate percentages
                suggested.best_percvotes(suggested.best_numvotes()/totalvotes)
                suggested.recommended_percvotes(suggested.recommended_numvotes()/totalvotes)
                suggested.notrecommended_percvotes(suggested.notrecommended_numvotes()/totalvotes)
                suggested.total_numvotes(totalvotes)
                if (numplayers<obj.minplayers() && !(suggested.total_numvotes()>0 && suggested.notrecommended_percvotes()<MINMAXPLAYER_NOTRECOMMENDED_OVERRIDE)){
                    suggested.description("Min Players: "+obj.minplayers())
                } else if (numplayers>obj.maxplayers() && !(suggested.total_numvotes()>0 && suggested.notrecommended_percvotes()<MINMAXPLAYER_NOTRECOMMENDED_OVERRIDE)){
                    suggested.description("Max Players: "+obj.maxplayers())
                } else if (totalvotes==0){
                    suggested.description("No Votes")
                } else {
                    let prefix = ""
                    if (obj.subtype()=="boardgameexpansion"){
                        prefix = "With Expansion: "+obj.name()+"\n"
                        suggested.expansion(true)
                    }
                    suggested.description("For Player Count: "+numplayers+"\n"+prefix+"Best: "+(suggested.best_percvotes()*100).toFixed(1)+"% ("+suggested.best_numvotes()+ " votes)\n"+
                    "Recommend: "+(suggested.recommended_percvotes()*100).toFixed(1)+"% ("+suggested.recommended_numvotes()+ " votes)\n"+
                    "Not: "+(suggested.notrecommended_percvotes()*100).toFixed(1)+"% ("+suggested.notrecommended_numvotes()+ " votes)\n")
                }
                
            }
            obj.minplaytime(parseInt(item.getElementsByTagName('minplaytime')[0].attributes['value'].value))
            obj.maxplaytime(parseInt(item.getElementsByTagName('maxplaytime')[0].attributes['value'].value))
            links = Array.from(item.getElementsByTagName('link'))
            obj.categories(links.filter(p => p.attributes["type"].value=="boardgamecategory").map(r => r.attributes['value'].value))
            obj.mechanics(links.filter(p => p.attributes["type"].value=="boardgamemechanic").map(r => r.attributes['value'].value))
            obj.families(links.filter(p => p.attributes["type"].value=="boardgamefamily").map(r => r.attributes['value'].value))
            links_expansions = links.filter(p => p.attributes["type"].value=="boardgameexpansion" && p.attributes["inbound"]==undefined)
            obj.expansion_names(links_expansions.map(r => r.attributes['value'].value))
            obj.expansion_ids(links_expansions.map(r => r.attributes['id'].value))
            ratings = item.getElementsByTagName('statistics')[0].getElementsByTagName("ratings")[0]
            obj.stats_rating_num(parseInt(ratings.getElementsByTagName("usersrated")[0].attributes['value'].value))
            obj.stats_rating_avg(parseFloat(ratings.getElementsByTagName("average")[0].attributes['value'].value))
            obj.stats_rating_bayesavg(parseFloat(ratings.getElementsByTagName("bayesaverage")[0].attributes['value'].value))
            obj.stats_rating_std(parseFloat(ratings.getElementsByTagName("stddev")[0].attributes['value'].value))
            obj.stats_weight_num(parseFloat(ratings.getElementsByTagName("numweights")[0].attributes['value'].value))
            obj.stats_weight_avg(parseFloat(ratings.getElementsByTagName("averageweight")[0].attributes['value'].value))
            ranks = ratings.getElementsByTagName("ranks")[0].getElementsByTagName("rank")
            for(var rank of ranks){
                obj.stats_ranks.push({
                    name: ko.observable(rank.attributes["friendlyname"].value),
                    rank: ko.observable(rank.attributes["value"].value),
                    bayesavg: ko.observable(rank.attributes["bayesaverage"].value)
                })
            }
        }
}
buildSuggestedPlayerCounts = function(){
    suggested_player_counts = ko.observableArray([])
    for(var i=0; i<13; i++){
        suggested_player_counts.push({//foreach: poll>results
            numplayers: ko.observable(i), //results[numplayers]
            best_numvotes: ko.observable(0), //results[0][numvotes]
            best_percvotes: ko.observable(0), //results[0][numvotes]/results[numplayers]
            recommended_numvotes: ko.observable(0), //results[1][numvotes]
            recommended_percvotes: ko.observable(0), //results[1][numvotes]/results[numplayers]
            notrecommended_numvotes: ko.observable(0), //results[2][numvotes]
            notrecommended_percvotes: ko.observable(0), //results[2][numvotes]/results[numplayers]
            total_numvotes: ko.observable(0),
            description: ko.observable("No Votes"),
            expansion: ko.observable(false)
        })
    }
    return suggested_player_counts
}
getCollectionRatingValue = function(item, tagName){
    let stats = item.getElementsByTagName('stats')[0]
    if(stats == undefined){
        return 0
    }
    let rating = stats.getElementsByTagName('rating')[0]
    if(rating == undefined){
        return 0
    }
    let valueNode = rating.getElementsByTagName(tagName)[0]
    if(valueNode == undefined || valueNode.attributes['value'] == undefined){
        return 0
    }
    let value = parseFloat(valueNode.attributes['value'].value)
    return isNaN(value) ? 0 : value
}
CollectionItem = function(item,username){
    this.owners = ko.observableArray([username])
    this.objectid = ko.observable(parseInt(item.attributes['objectid'].value))
    this.subtype = ko.observable(item.attributes['subtype'].value)
    this.isBoardgame = ko.computed(() => this.subtype()=="boardgame",this)
    this.isExpansion = ko.computed(() => this.subtype()=="boardgameexpansion",this)
    this.name = ko.observable(item.getElementsByTagName('name')[0].textContent) //item.getElementsByTagName('originalname').length>0?item.getElementsByTagName('originalname')[0].textContent:
    this.yearpublished = ko.observable(parseInt(item.getElementsByTagName('yearpublished')[0].textContent))
    var thumbnail = item.getElementsByTagName('thumbnail')[0]
    this.image = ko.observable(thumbnail ? thumbnail.textContent : "") //image
    this.status_own = ko.observable(item.getElementsByTagName('status')[0].attributes['own'].value=="1")
    this.numplays = ko.observable(item.getElementsByTagName('numplays')[0].textContent)
    //Populated in 2nd call
    this.description = ko.observable("") //description
    this.minplayers  = ko.observable(0) //minplayers
    this.maxplayers  = ko.observable(0) //maxplayers
    this.suggested_player_counts = buildSuggestedPlayerCounts() //poll[name="suggested_numplayers"]
    this.minplaytime  = ko.observable(0) //minplaytime
    this.maxplaytime  = ko.observable(0) //maxplaytime
    this.categories = ko.observableArray([]) //link[type="boardgamecategory"]
    this.mechanics = ko.observableArray([]) //link[type="boardgamemechanic"]
    this.families = ko.observableArray([]) //link[type="boardgamefamily"]
    this.expansion_names = ko.observableArray([]) //link[type="boardgameexpansion"]
    this.expansion_ids = ko.observableArray([])
    this.expansions = ko.computed(function(){
        return this.expansion_ids().map(id => koModel.all_games_byid[id]).filter(g => g!=undefined)
    },this)
    this.categories_with_expansions = ko.computed(function(){
        return [this.categories(), ...this.expansions().map(e => e.categories())].flat().filter((value, index, array) => array.indexOf(value) == index)
    },this)
    this.mechanics_with_expansions = ko.computed(function(){
        return [this.mechanics(), ...this.expansions().map(e => e.mechanics())].flat().filter((value, index, array) => array.indexOf(value) == index)
    },this)
    this.families_with_expansions = ko.computed(function(){
        return [this.families(), ...this.expansions().map(e => e.families())].flat().filter((value, index, array) => array.indexOf(value) == index)
    },this)
    this.suggested_player_counts_with_expansions  = function(playernum){
        let options = [this.suggested_player_counts()[playernum], ...this.expansions().map(e => e.suggested_player_counts()[playernum])]
        let best = options[0]
        for(var option of options){
            if ( option!=undefined && option.total_numvotes()>best.total_numvotes() ){
            // if ( (option.best_percvotes()>best.best_percvotes()) || (option.total_numvotes()>0 && (option.notrecommended_percvotes()<best.notrecommended_percvotes())) ){
                best = option
            }
        }
        return best
    }
    this.minplayers_from_suggested = ko.computed(function(){
        return Math.min(this.minplayers(), ...this.suggested_player_counts().filter(p=>p.notrecommended_percvotes()<MINMAXPLAYER_NOTRECOMMENDED_OVERRIDE && p.notrecommended_numvotes()>0).map(p => p.numplayers()))
    }, this)
    this.maxplayers_from_suggested = ko.computed(function(){
        return Math.max(this.maxplayers(), ...this.suggested_player_counts().filter(p=>p.notrecommended_percvotes()<MINMAXPLAYER_NOTRECOMMENDED_OVERRIDE && p.notrecommended_numvotes()>0).map(p => p.numplayers()))
    }, this)
    this.minplayers_with_expansions = ko.computed(function(){
        return Math.min(this.minplayers_from_suggested(), ...this.expansions().map(e => e.minplayers_from_suggested()))
    },this)
    this.maxplayers_with_expansions = ko.computed(function(){
        return Math.max(this.maxplayers_from_suggested(), ...this.expansions().map(e => e.maxplayers_from_suggested()))
    },this)
    this.showExpansions = ko.observable(false),
    this.stats_rating_num = ko.observable(getCollectionRatingValue(item, "usersrated")), //statistics>ratings>userrated[value]
    this.stats_rating_avg = ko.observable(getCollectionRatingValue(item, "average")), //statistics>ratings>average[value]
    this.stats_rating_bayesavg = ko.observable(getCollectionRatingValue(item, "bayesaverage")), //statistics>ratings>bayesaverage[value]
    this.stats_rating_std = ko.observable(getCollectionRatingValue(item, "stddev")) //statistics>ratings>stddev[value]
    this.stats_weight_num = ko.observable(getCollectionRatingValue(item, "numweights")) //statistics>ratings>numweights[value]
    this.stats_weight_avg = ko.observable(getCollectionRatingValue(item, "averageweight")) //statistics>ratings>averageweight[value]
    this.stats_ranks = ko.observableArray([]) //foreach: statistics>ratings>ranks>rank {name, value}
}
collectionGeekRating = function(ci){
    return ci.stats_rating_bayesavg() || ci.stats_rating_avg() || 0
}
sortCollectionItemsByGeekRating = function(items){
    return items.sort((a,b) => collectionGeekRating(b) - collectionGeekRating(a))
}
refreshExpansionLinks = function(){
    for(var game of koModel.base_games()){
        game.expansion_ids.valueHasMutated()
    }
}
addCollectionItems = function(data, username, includeInMainList){
    let collectionItems = []
    let items = data.children[0].children
    for (var item of items){
        ci = new CollectionItem(item,username)
        if(includeInMainList && !ci.isBoardgame()){
            continue
        }
        if(!includeInMainList && !ci.isExpansion()){
            continue
        }
        isDuplicate = ci.objectid() in koModel.all_games_byid
        if(ci.status_own()){
            if (!isDuplicate){
                collectionItems.push(ci)
                koModel.all_games_byid[ci.objectid()] = ci
                if(includeInMainList){
                    koModel.all_games.push(ci)
                }
            } else {
                ci = koModel.all_games_byid[ci.objectid()]
                if (!ci.owners().includes(username)){
                    ci.owners.push(username)
                }
            }
        }
    }
    if(!includeInMainList){
        refreshExpansionLinks()
    }
    return sortCollectionItemsByGeekRating(collectionItems).map(ci => ci.objectid())
}
processCollection = function(username){
    return getCollection(username, {
        own: "1",
        stats: "1",
        excludesubtype: "boardgameexpansion"
    }).then(data => {
        return getThings(addCollectionItems(data, username, true), false)
    }).then(() => {
        return getCollection(username, {
            own: "1",
            stats: "1",
            subtype: "boardgameexpansion"
        })
    }).then(data => {
        return getThings(addCollectionItems(data, username, false), true)
    }) //https://boardgamegeek.com/xmlapi2/thing?id=241451,180263&stats=1
}
loadData = function(){
    ko.options.deferUpdates = true
    koModel = new BGGModel()
    ko.applyBindings(koModel);

    setTimeout(function() {
        const urlParams = new URLSearchParams(window.location.search);
        let username = urlParams.get('name')
        if (username){
            koModel.username(username)
        }
    })
    //read arguments (username)
    //if username not empty, dispatch job
    
}
document.addEventListener("DOMContentLoaded", function(event) { 
    loadData()
});
